"use client";

import {
  ABOUT_VISIBILITY_CONTROLS,
  AboutDetails,
  DEFAULT_ABOUT_DETAILS,
  ExtraAboutSection,
  getStoredAboutDetails,
  normalizeAboutDetails,
  saveStoredAboutDetails,
} from "@/data/about-data";
import { compressImageFile } from "@/utils/image-compression";
import { supabase } from "@/utils/supabase/client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

async function uploadAboutStagePhoto(stageId: string, file: File): Promise<string> {
  const compressed = await compressImageFile(file, {
    maxWidth: 1200,
    maxHeight: 1200,
    quality: 0.8,
    targetFormat: "image/webp",
  });

  const ext = compressed.file.name.split(".").pop() || "webp";
  const filePath = `about/${stageId}-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("gavika-project-files")
    .upload(filePath, compressed.file, {
      contentType: compressed.file.type || "image/webp",
      upsert: true,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data: urlData } = supabase.storage
    .from("gavika-project-files")
    .getPublicUrl(filePath);

  return urlData.publicUrl;
}

export default function AdminAboutEditor() {
  const [form, setForm] = useState<AboutDetails>(() => getStoredAboutDetails());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhotoIdx, setUploadingPhotoIdx] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Extra Section Form State
  const [extraEditingId, setExtraEditingId] = useState<string>("");
  const [extraTitle, setExtraTitle] = useState("");
  const [extraText, setExtraText] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/about", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (active && data?.details) {
            const normalized = normalizeAboutDetails(data.details);
            setForm(normalized);
            saveStoredAboutDetails(normalized);
          }
        }
      } catch {
        // Ignore network errors; local fallback already loaded
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const persistDetails = useCallback(
    async (nextDetails: AboutDetails, successMsg?: string) => {
      setSaving(true);
      setFeedback(null);
      const normalized = saveStoredAboutDetails(nextDetails);

      try {
        let {
          data: { session },
        } = await supabase.auth.getSession();

        // Proactively refresh if token is missing or within 60s of expiry
        const expiresAtMs = session?.expires_at ? session.expires_at * 1000 : 0;
        if (!session?.access_token || (expiresAtMs > 0 && expiresAtMs < Date.now() + 60_000)) {
          const { data: refreshed } = await supabase.auth.refreshSession();
          if (refreshed?.session) {
            session = refreshed.session;
          }
        }

        if (!session?.access_token) {
          throw new Error("Admin session expired. Please refresh and sign in again.");
        }

        const sendSaveRequest = (token: string) =>
          fetch("/api/about", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ details: normalized }),
          });

        let res = await sendSaveRequest(session.access_token);

        // Retry once with a freshly refreshed session if server returned 401
        if (res.status === 401) {
          const { data: refreshed } = await supabase.auth.refreshSession();
          if (refreshed?.session?.access_token) {
            res = await sendSaveRequest(refreshed.session.access_token);
          }
        }

        const result = await res.json();
        if (!res.ok) {
          throw new Error(result?.error || "Failed to save About page settings.");
        }

        if (result?.details) {
          const synced = normalizeAboutDetails(result.details);
          setForm(synced);
          saveStoredAboutDetails(synced);
        }

        setFeedback({
          type: "success",
          text:
            successMsg ||
            "About page updated successfully! Changes are live on /about.",
        });
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error
              ? err.message
              : "Could not save About page changes.",
        });
      } finally {
        setSaving(false);
      }
    },
    []
  );

  async function handleSaveAll(e?: React.FormEvent) {
    if (e) e.preventDefault();
    await persistDetails(form);
  }

  async function handleResetDefaults() {
    if (
      !confirm(
        "Reset all About page text, visibility switches, and extra sections back to the original defaults?"
      )
    ) {
      return;
    }
    const fresh = normalizeAboutDetails(DEFAULT_ABOUT_DETAILS);
    setForm(fresh);
    await persistDetails(fresh, "About page reset to default content.");
  }

  async function handleQualityPhotoUpload(index: number, file: File | undefined) {
    if (!file) return;
    setUploadingPhotoIdx(index);
    setFeedback(null);

    try {
      const stageId = form.qualityPhotos[index]?.id || `stage-${index + 1}`;
      const publicUrl = await uploadAboutStagePhoto(stageId, file);

      setForm((prev) => {
        const nextPhotos = [...prev.qualityPhotos];
        nextPhotos[index] = {
          ...nextPhotos[index],
          image: publicUrl,
        };
        return { ...prev, qualityPhotos: nextPhotos };
      });

      setFeedback({
        type: "success",
        text: `Uploaded photo for "${form.qualityPhotos[index]?.label || stageId}". Click "Save All Changes" to publish.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to upload workshop photo.",
      });
    } finally {
      setUploadingPhotoIdx(null);
    }
  }

  async function handleSaveExtraSection(e: React.FormEvent) {
    e.preventDefault();
    const title = extraTitle.trim();
    const text = extraText.trim();
    if (!title || !text) return;

    const existingList = form.extraSections || [];
    let updatedExtra: ExtraAboutSection[];

    if (extraEditingId) {
      updatedExtra = existingList.map((sec) =>
        sec.id === extraEditingId ? { ...sec, title, text } : sec
      );
    } else {
      updatedExtra = [
        ...existingList,
        {
          id: `about-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          text,
          archived: false,
        },
      ];
    }

    const nextDetails: AboutDetails = {
      ...form,
      extraSections: updatedExtra,
    };
    setForm(nextDetails);
    setExtraEditingId("");
    setExtraTitle("");
    setExtraText("");
    await persistDetails(
      nextDetails,
      extraEditingId
        ? `Updated section "${title}".`
        : `Added extra About section "${title}".`
    );
  }

  async function handleToggleExtraArchive(id: string) {
    const existingList = form.extraSections || [];
    const target = existingList.find((s) => s.id === id);
    const updatedExtra = existingList.map((sec) =>
      sec.id === id ? { ...sec, archived: !sec.archived } : sec
    );
    const nextDetails: AboutDetails = { ...form, extraSections: updatedExtra };
    setForm(nextDetails);
    await persistDetails(
      nextDetails,
      target?.archived
        ? `Restored "${target.title}" to About page.`
        : `Archived "${target?.title}" (hidden from About page).`
    );
  }

  async function handleDeleteExtraSection(id: string) {
    const target = (form.extraSections || []).find((s) => s.id === id);
    if (!confirm(`Delete extra About section "${target?.title || ""}"?`)) return;
    const updatedExtra = (form.extraSections || []).filter((sec) => sec.id !== id);
    const nextDetails: AboutDetails = { ...form, extraSections: updatedExtra };
    setForm(nextDetails);
    if (extraEditingId === id) {
      setExtraEditingId("");
      setExtraTitle("");
      setExtraText("");
    }
    await persistDetails(nextDetails, "Extra About section deleted.");
  }

  const visibleCount = ABOUT_VISIBILITY_CONTROLS.filter(
    (c) => form.visibility[c.key] !== false
  ).length;

  return (
    <div className="space-y-8">
      {/* Top Header & Save Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white rounded-2xl p-6 border border-[#e7dccd] shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-2xl sm:text-3xl font-serif font-semibold text-[#3d281c]">
              About Page Editor
            </h2>
            {loading && (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#faf7f2] border border-[#e7dccd] text-[#8b6f47]">
                Syncing...
              </span>
            )}
          </div>
          <p className="text-sm text-gray-600 mt-1">
            Customize your brand story, contact info, materials, 5-step process, workshop photos, and section visibility.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href="/about"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[#5a3927] bg-[#faf7f2] hover:bg-[#f0e7dc] border border-[#d8c7b3] transition"
          >
            <span>Preview About Page</span>
            <span>↗</span>
          </Link>

          <button
            type="button"
            onClick={handleResetDefaults}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium text-gray-600 bg-white hover:bg-gray-100 border border-gray-300 transition cursor-pointer disabled:opacity-50"
          >
            Reset Defaults
          </button>

          <button
            type="button"
            onClick={() => handleSaveAll()}
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-[#7a5235] hover:bg-[#5a3927] transition shadow-sm cursor-pointer disabled:opacity-50"
          >
            <span>{saving ? "Saving..." : "Save All Changes"}</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-sm font-medium border flex items-center justify-between gap-3 ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          <span>
            {feedback.type === "success" ? "✅ " : "⚠️ "}
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs opacity-70 hover:opacity-100 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      <form onSubmit={handleSaveAll} className="space-y-8">
        {/* 1. Business & Contact Details */}
        <section className="bg-white rounded-2xl p-6 sm:p-8 border border-[#e7dccd] shadow-xs space-y-5">
          <div className="border-b border-[#f0e6d8] pb-3">
            <h3 className="text-lg font-serif font-semibold text-[#3d281c]">
              1. Studio & Contact Details
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Displayed in the Contact card, hero badge, founder signature, and About footer.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Business / Studio Name
              </label>
              <input
                type="text"
                value={form.businessName}
                onChange={(e) =>
                  setForm((p) => ({ ...p, businessName: e.target.value }))
                }
                placeholder="Gavika Furnitech"
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Owner / Founder Name
              </label>
              <input
                type="text"
                value={form.ownerName}
                onChange={(e) =>
                  setForm((p) => ({ ...p, ownerName: e.target.value }))
                }
                placeholder="e.g. Tejas Chouhan & Ankit Lohar"
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Contact Card Heading
              </label>
              <input
                type="text"
                value={form.contactHeading}
                onChange={(e) =>
                  setForm((p) => ({ ...p, contactHeading: e.target.value }))
                }
                placeholder="Contact our team."
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Phone Helpline
              </label>
              <input
                type="text"
                value={form.helpline}
                onChange={(e) =>
                  setForm((p) => ({ ...p, helpline: e.target.value }))
                }
                placeholder="6378575020"
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                WhatsApp Number
              </label>
              <input
                type="text"
                value={form.whatsapp}
                onChange={(e) =>
                  setForm((p) => ({ ...p, whatsapp: e.target.value }))
                }
                placeholder="6378575020"
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Contact Email
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) =>
                  setForm((p) => ({ ...p, email: e.target.value }))
                }
                placeholder="gavikafurnitech@gmail.com"
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Instagram Handle or URL
              </label>
              <input
                type="text"
                value={form.instagram}
                onChange={(e) =>
                  setForm((p) => ({ ...p, instagram: e.target.value }))
                }
                placeholder="@gavikafurnitech"
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Workshop & Studio Address
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) =>
                  setForm((p) => ({ ...p, address: e.target.value }))
                }
                placeholder="Rajasthan, India"
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>
          </div>
        </section>

        {/* 2. Hero, Brand Story, Philosophy & Assurance */}
        <section className="bg-white rounded-2xl p-6 sm:p-8 border border-[#e7dccd] shadow-xs space-y-6">
          <div className="border-b border-[#f0e6d8] pb-3">
            <h3 className="text-lg font-serif font-semibold text-[#3d281c]">
              2. Hero Story, Philosophy & Warranty
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Core storytelling headings and descriptions across the About page.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Hero Headline Tagline
              </label>
              <input
                type="text"
                value={form.heroTagline}
                onChange={(e) =>
                  setForm((p) => ({ ...p, heroTagline: e.target.value }))
                }
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Brand Overview Heading
              </label>
              <input
                type="text"
                value={form.overviewHeading}
                onChange={(e) =>
                  setForm((p) => ({ ...p, overviewHeading: e.target.value }))
                }
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Design Philosophy Heading
              </label>
              <input
                type="text"
                value={form.philosophyHeading}
                onChange={(e) =>
                  setForm((p) => ({ ...p, philosophyHeading: e.target.value }))
                }
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Overview Story
              </label>
              <textarea
                rows={4}
                value={form.overviewStory}
                onChange={(e) =>
                  setForm((p) => ({ ...p, overviewStory: e.target.value }))
                }
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Philosophy Description
              </label>
              <textarea
                rows={4}
                value={form.philosophy}
                onChange={(e) =>
                  setForm((p) => ({ ...p, philosophy: e.target.value }))
                }
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Customization & Warranty Heading
              </label>
              <input
                type="text"
                value={form.assuranceHeading}
                onChange={(e) =>
                  setForm((p) => ({ ...p, assuranceHeading: e.target.value }))
                }
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Customization & Warranty Details
              </label>
              <textarea
                rows={3}
                value={form.assurance}
                onChange={(e) =>
                  setForm((p) => ({ ...p, assurance: e.target.value }))
                }
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>
          </div>
        </section>

        {/* 3. Materials & Craftsmanship (3 Cards) */}
        <section className="bg-white rounded-2xl p-6 sm:p-8 border border-[#e7dccd] shadow-xs space-y-5">
          <div className="border-b border-[#f0e6d8] pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-serif font-semibold text-[#3d281c]">
                3. Materials & Craftsmanship Cards
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Section heading and the 3 numbered highlight cards.
              </p>
            </div>
            <div className="w-full sm:w-72">
              <input
                type="text"
                value={form.materialsHeading}
                onChange={(e) =>
                  setForm((p) => ({ ...p, materialsHeading: e.target.value }))
                }
                placeholder="Materials & craftsmanship"
                className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {form.materials.map((card, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-[#faf7f2] border border-[#e7dccd] space-y-3"
              >
                <span className="inline-block text-xs font-bold text-[#8b6f47]">
                  Card 0{idx + 1}
                </span>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    value={card.title}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((prev) => {
                        const next = [...prev.materials];
                        next[idx] = { ...next[idx], title: val };
                        return { ...prev, materials: next };
                      });
                    }}
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-[#7a5235]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                    Description
                  </label>
                  <textarea
                    rows={4}
                    value={card.text}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((prev) => {
                        const next = [...prev.materials];
                        next[idx] = { ...next[idx], text: val };
                        return { ...prev, materials: next };
                      });
                    }}
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#7a5235]"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Custom Design CTA Section */}
        <section className="bg-white rounded-2xl p-6 sm:p-8 border border-[#e7dccd] shadow-xs space-y-5">
          <div className="border-b border-[#f0e6d8] pb-3">
            <h3 className="text-lg font-serif font-semibold text-[#3d281c]">
              4. Custom Design Banner CTA
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Call-to-action banner encouraging bespoke custom furniture orders.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Kicker Heading
              </label>
              <input
                type="text"
                value={form.customDesignHeading}
                onChange={(e) =>
                  setForm((p) => ({ ...p, customDesignHeading: e.target.value }))
                }
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Main Tagline
              </label>
              <input
                type="text"
                value={form.customDesignTagline}
                onChange={(e) =>
                  setForm((p) => ({ ...p, customDesignTagline: e.target.value }))
                }
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                CTA Button Text
              </label>
              <input
                type="text"
                value={form.customDesignButton}
                onChange={(e) =>
                  setForm((p) => ({ ...p, customDesignButton: e.target.value }))
                }
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Description
              </label>
              <textarea
                rows={2}
                value={form.customDesignDescription}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    customDesignDescription: e.target.value,
                  }))
                }
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>
          </div>
        </section>

        {/* 5. 5-Step Process & Workshop Quality Photos */}
        <section className="bg-white rounded-2xl p-6 sm:p-8 border border-[#e7dccd] shadow-xs space-y-6">
          <div className="border-b border-[#f0e6d8] pb-3">
            <h3 className="text-lg font-serif font-semibold text-[#3d281c]">
              5. Process Timeline & Workshop Quality Photos
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Customize the 5 craftsmanship milestones and the 4 workshop stage photos inside Step 04.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Process Section Heading
              </label>
              <input
                type="text"
                value={form.processHeading}
                onChange={(e) =>
                  setForm((p) => ({ ...p, processHeading: e.target.value }))
                }
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Process Intro Subtitle
              </label>
              <input
                type="text"
                value={form.processIntro}
                onChange={(e) =>
                  setForm((p) => ({ ...p, processIntro: e.target.value }))
                }
                className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>
          </div>

          {/* 5 Steps */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {form.processSteps.map((step, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-xl bg-[#faf7f2] border border-[#e7dccd] space-y-2"
              >
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#7a5235] text-white text-[11px] font-bold">
                  0{idx + 1}
                </span>
                <input
                  type="text"
                  value={step.title}
                  onChange={(e) => {
                    const val = e.target.value;
                    setForm((prev) => {
                      const next = [...prev.processSteps];
                      next[idx] = { ...next[idx], title: val };
                      return { ...prev, processSteps: next };
                    });
                  }}
                  placeholder={`Step ${idx + 1} Title`}
                  className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-[#7a5235]"
                />
                <textarea
                  rows={3}
                  value={step.text}
                  onChange={(e) => {
                    const val = e.target.value;
                    setForm((prev) => {
                      const next = [...prev.processSteps];
                      next[idx] = { ...next[idx], text: val };
                      return { ...prev, processSteps: next };
                    });
                  }}
                  placeholder="Step description"
                  className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#7a5235]"
                />
              </div>
            ))}
          </div>

          {/* 4 Quality Photos */}
          <div className="pt-4 border-t border-[#f0e6d8] space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#8b6f47]">
              Workshop Quality Check Photos (Shown inside Step 04)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {form.qualityPhotos.map((photo, idx) => (
                <div
                  key={photo.id || idx}
                  className="rounded-xl border border-[#e7dccd] bg-[#faf7f2] p-3 space-y-2.5"
                >
                  <div className="aspect-[4/3] rounded-lg overflow-hidden bg-stone-200 border border-[#ded5c8] relative">
                    {photo.image ? (
                      <img
                        src={photo.image}
                        alt={photo.label}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-stone-400">
                        No photo set
                      </div>
                    )}
                    {uploadingPhotoIdx === idx && (
                      <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white text-xs font-semibold">
                        Uploading...
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 mb-0.5">
                      Stage Label
                    </label>
                    <input
                      type="text"
                      value={photo.label}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm((prev) => {
                          const next = [...prev.qualityPhotos];
                          next[idx] = { ...next[idx], label: val };
                          return { ...prev, qualityPhotos: next };
                        });
                      }}
                      className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#7a5235]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 mb-0.5">
                      Photo URL
                    </label>
                    <input
                      type="url"
                      value={photo.image}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm((prev) => {
                          const next = [...prev.qualityPhotos];
                          next[idx] = { ...next[idx], image: val };
                          return { ...prev, qualityPhotos: next };
                        });
                      }}
                      placeholder="https://..."
                      className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#7a5235]"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-0.5">
                    <label className="flex-1 inline-flex items-center justify-center px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white hover:bg-[#f0e7dc] text-[#5a3927] border border-[#d8c7b3] cursor-pointer transition">
                      <span>📷 Upload</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          handleQualityPhotoUpload(idx, f);
                        }}
                      />
                    </label>
                    {photo.image && (
                      <button
                        type="button"
                        onClick={() => {
                          setForm((prev) => {
                            const next = [...prev.qualityPhotos];
                            next[idx] = { ...next[idx], image: "" };
                            return { ...prev, qualityPhotos: next };
                          });
                        }}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-red-600 bg-white hover:bg-red-50 border border-red-200 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. Section Visibility Controls (Archive / Show) */}
        <section className="bg-white rounded-2xl p-6 sm:p-8 border border-[#e7dccd] shadow-xs space-y-5">
          <div className="border-b border-[#f0e6d8] pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-serif font-semibold text-[#3d281c]">
                6. Section Visibility Controls
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Hide (archive) or display any individual section on the live About page without losing its text.
              </p>
            </div>
            <span className="text-xs font-semibold text-[#7a5235] bg-[#faf7f2] px-3 py-1 rounded-full border border-[#e7dccd]">
              {visibleCount} / {ABOUT_VISIBILITY_CONTROLS.length} Sections Visible
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {ABOUT_VISIBILITY_CONTROLS.map((ctrl) => {
              const isVisible = form.visibility[ctrl.key] !== false;
              return (
                <label
                  key={String(ctrl.key)}
                  className={`flex items-start justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                    isVisible
                      ? "bg-[#faf7f2] border-[#ded5c8]"
                      : "bg-gray-50 border-gray-200 opacity-75"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#29251f]">
                      {ctrl.label}
                    </p>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      {ctrl.description}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <input
                      type="checkbox"
                      checked={isVisible}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          visibility: {
                            ...prev.visibility,
                            [ctrl.key]: e.target.checked,
                          },
                        }))
                      }
                      className="h-4 w-4 accent-[#7a5235] rounded cursor-pointer"
                    />
                    <span
                      className={`text-[10px] font-semibold ${
                        isVisible ? "text-emerald-700" : "text-gray-400"
                      }`}
                    >
                      {isVisible ? "Visible" : "Hidden"}
                    </span>
                  </div>
                </label>
              );
            })}
          </div>
        </section>

        {/* Bottom Save Button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-7 py-3 rounded-xl text-sm font-semibold text-white bg-[#7a5235] hover:bg-[#5a3927] transition shadow-md cursor-pointer disabled:opacity-50"
          >
            <span>{saving ? "Saving Changes..." : "Save All About Page Changes"}</span>
          </button>
        </div>
      </form>

      {/* 7. Extra Dynamic Sections Manager (Add, Edit, Archive/Restore, Delete) */}
      <section className="bg-white rounded-2xl p-6 sm:p-8 border border-[#e7dccd] shadow-xs space-y-6">
        <div className="border-b border-[#f0e6d8] pb-3">
          <h3 className="text-lg font-serif font-semibold text-[#3d281c]">
            7. Extra About Sections
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Add custom announcements, showroom hours, certifications, or FAQs at the bottom of your About page.
          </p>
        </div>

        {/* Add / Edit Extra Section Form */}
        <form
          onSubmit={handleSaveExtraSection}
          className="p-5 rounded-xl bg-[#faf7f2] border border-[#e7dccd] space-y-4"
        >
          <p className="text-xs font-bold uppercase tracking-wider text-[#7a5235]">
            {extraEditingId ? "Edit Extra Section" : "Add Extra About Section"}
          </p>

          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Section Title *
              </label>
              <input
                type="text"
                required
                value={extraTitle}
                onChange={(e) => setExtraTitle(e.target.value)}
                placeholder="e.g. Showroom Visiting Hours"
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Section Content *
              </label>
              <textarea
                rows={3}
                required
                value={extraText}
                onChange={(e) => setExtraText(e.target.value)}
                placeholder="Write the details for this section..."
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#7a5235]"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-[#29251f] hover:bg-[#7a5235] transition cursor-pointer disabled:opacity-50"
            >
              {extraEditingId ? "Save Section ↗" : "Add Section ↗"}
            </button>

            {extraEditingId && (
              <button
                type="button"
                onClick={() => {
                  setExtraEditingId("");
                  setExtraTitle("");
                  setExtraText("");
                }}
                className="px-4 py-2 rounded-xl text-xs font-medium text-gray-600 bg-white border border-gray-300 hover:bg-gray-100 cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>

        {/* List of Extra Sections */}
        <div className="space-y-3">
          {!form.extraSections || form.extraSections.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-6 bg-[#faf7f2]/50 rounded-xl border border-dashed border-[#ded5c8]">
              No extra About sections added yet.
            </p>
          ) : (
            form.extraSections.map((section) => (
              <article
                key={section.id}
                className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
                  section.archived
                    ? "bg-gray-50 border-gray-200 opacity-75"
                    : "bg-white border-[#e7dccd]"
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-serif font-semibold text-[#29251f] text-base">
                      {section.title}
                    </h4>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                        section.archived
                          ? "bg-gray-100 text-gray-500 border-gray-200"
                          : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      }`}
                    >
                      {section.archived
                        ? "Archived — hidden from About page"
                        : "Published on About page"}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 line-clamp-2">
                    {section.text}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setExtraEditingId(section.id);
                      setExtraTitle(section.title);
                      setExtraText(section.text);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#5a3927] bg-[#faf7f2] hover:bg-[#f0e7dc] border border-[#d8c7b3] cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleExtraArchive(section.id)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-700 bg-white hover:bg-gray-100 border border-gray-300 cursor-pointer"
                  >
                    {section.archived ? "Restore" : "Archive"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteExtraSection(section.id)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-red-600 bg-white hover:bg-red-50 border border-red-200 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
