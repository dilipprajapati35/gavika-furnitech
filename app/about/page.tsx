"use client";

import {
  AboutDetails,
  DEFAULT_ABOUT_DETAILS,
  getStoredAboutDetails,
  normalizeAboutDetails,
  saveStoredAboutDetails,
} from "@/data/about-data";
import { supabase } from "@/utils/supabase/client";
import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function AboutPage() {
  const router = useRouter();
  const [about, setAbout] = useState<AboutDetails>(DEFAULT_ABOUT_DETAILS);
  const [sessionUser, setSessionUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    let active = true;

    // Load stored about details asynchronously after hydration for instant display, then sync server settings
    Promise.resolve().then(() => {
      if (active) setAbout(getStoredAboutDetails());
    });

    fetch("/api/about", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.details) {
          const normalized = normalizeAboutDetails(data.details);
          setAbout(normalized);
          saveStoredAboutDetails(normalized);
        }
      })
      .catch(() => {
        // Fallback to local/default
      });

    // Listen to storage events so changes in admin editor sync instantly
    const handleStorage = (e: StorageEvent) => {
      if (
        e.key === "gavika-furniture-about-details" ||
        e.key === "ss-furniture-about-details"
      ) {
        setAbout(getStoredAboutDetails());
      }
    };
    window.addEventListener("storage", handleStorage);

    const checkAdmin = (userId: string | undefined) => {
      if (!userId) {
        setIsAdmin(false);
        return;
      }
      supabase
        .from("admin_users")
        .select("user_id")
        .eq("user_id", userId)
        .maybeSingle()
        .then(({ data }) => {
          if (active) setIsAdmin(Boolean(data));
        });
    };

    // Check user auth & admin status
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return;
      setSessionUser(session?.user || null);
      checkAdmin(session?.user?.id);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setSessionUser(session?.user || null);
      checkAdmin(session?.user?.id);
    });

    return () => {
      active = false;
      window.removeEventListener("storage", handleStorage);
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined" && about.businessName) {
      document.title = `About — ${about.businessName}`;
    }
  }, [about.businessName]);

  const vis = about.visibility || {};
  const showOverview = vis.overview !== false;
  const showContacts = vis.contacts !== false;
  const showHeroTagline = vis.heroTagline !== false;
  const showOwner = vis.owner !== false;
  const showAddress = vis.address !== false;
  const showPhilosophy = vis.philosophy !== false;
  const showMaterials =
    vis.materials !== false &&
    about.materials.some((m) => m.title.trim() || m.text.trim());
  const showProcess = vis.process !== false;
  const showCustomDesign = vis.customDesign !== false;
  const showAssurance = vis.assurance !== false;

  const cleanPhone = (about.helpline || "6378575020").replace(/[^\d+]/g, "");
  const waDigits = (about.whatsapp || "6378575020").replace(/\D/g, "");
  const waLink = `https://wa.me/${waDigits.length === 10 ? `91${waDigits}` : waDigits}`;
  const instaHandle = (about.instagram || "gavika_furnitech")
    .replace(/^@/, "")
    .replace(/\/$/, "");
  const instaLink = instaHandle.startsWith("http")
    ? instaHandle
    : `https://www.instagram.com/${instaHandle}/`;

  return (
    <main className="min-h-screen bg-[#f8f5ef] text-[#29251f]">
      {/* Sticky Header Navigation */}
      <header className="sticky top-0 z-50 border-b border-[#ded5c8] bg-[#f8f5ef]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4 sm:py-5">
          <Link href="/" className="flex items-center gap-3">
            <img
              src="/Gavika-new-logo.png"
              alt="Gavika Furnitech"
              className="h-14 w-auto object-contain"
            />
            <div>
              <p className="text-xl font-semibold tracking-wide text-[#29251f]">
                Gavika Furnitech
              </p>
              <p className="text-xs tracking-[0.2em] text-[#8b6f47]">
                PREMIUM FURNITURE
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium md:flex">
            <Link href="/" className="hover:text-[#8b6f47] transition">
              Home
            </Link>
            <Link href="/furniture" className="hover:text-[#8b6f47] transition">
              Furniture
            </Link>
            <Link
              href="/custom-furniture"
              className="hover:text-[#8b6f47] transition"
            >
              Custom Furniture
            </Link>
            <Link
              href="/about"
              className="text-[#8b6f47] font-semibold transition"
            >
              About
            </Link>
            <Link href="/#contact" className="hover:text-[#8b6f47] transition">
              Contact
            </Link>

            {sessionUser ? (
              <div className="flex items-center gap-3">
                <Link
                  href={isAdmin ? "/admin/dashboard" : "/account"}
                  className="font-semibold text-[#8b6f47] flex items-center gap-1.5 hover:text-[#5a3927] transition"
                >
                  <span>👤</span>
                  <span>{isAdmin ? "Admin Dashboard" : "My Account"}</span>
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    await supabase.auth.signOut();
                    router.replace("/login?logged_out=true");
                  }}
                  className="text-xs text-gray-400 hover:text-red-600 transition cursor-pointer"
                >
                  Logout
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="rounded-full bg-[#29251f] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#7a5235] transition"
              >
                Login
              </Link>
            )}
          </nav>

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="rounded-lg p-2 text-gray-700 hover:bg-gray-100 md:hidden"
            aria-label="Toggle menu"
          >
            <svg
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              {mobileMenuOpen ? (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              ) : (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              )}
            </svg>
          </button>
        </div>

        {/* Mobile Dropdown */}
        {mobileMenuOpen && (
          <div className="border-t border-[#ded5c8] bg-[#f8f5ef] px-6 py-4 md:hidden">
            <nav className="flex flex-col gap-4 text-sm font-medium">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className="hover:text-[#8b6f47]"
              >
                Home
              </Link>
              <Link
                href="/furniture"
                onClick={() => setMobileMenuOpen(false)}
                className="hover:text-[#8b6f47]"
              >
                Furniture
              </Link>
              <Link
                href="/custom-furniture"
                onClick={() => setMobileMenuOpen(false)}
                className="hover:text-[#8b6f47]"
              >
                Custom Furniture
              </Link>
              <Link
                href="/about"
                onClick={() => setMobileMenuOpen(false)}
                className="text-[#8b6f47] font-semibold"
              >
                About
              </Link>
              <Link
                href="/#contact"
                onClick={() => setMobileMenuOpen(false)}
                className="hover:text-[#8b6f47]"
              >
                Contact
              </Link>

              {sessionUser ? (
                <div className="flex flex-col gap-2 pt-2 border-t border-[#ded5c8]">
                  <Link
                    href={isAdmin ? "/admin/dashboard" : "/account"}
                    onClick={() => setMobileMenuOpen(false)}
                    className="font-semibold text-[#8b6f47]"
                  >
                    👤 {isAdmin ? "Admin Dashboard" : "My Account"}
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      await supabase.auth.signOut();
                      router.replace("/login?logged_out=true");
                    }}
                    className="text-left text-xs text-red-600 hover:underline cursor-pointer"
                  >
                    Logout
                  </button>
                </div>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="hover:text-[#8b6f47]"
                >
                  Login
                </Link>
              )}
            </nav>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-6 pt-12 pb-14 sm:pt-16 sm:pb-20">
        <div className="max-w-4xl">
          <div className="flex flex-wrap items-center gap-3 mb-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#f0e7dc] border border-[#ded5c8] px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[#7a5235]">
              <span>✨</span> About {about.businessName || "Gavika Furnitech"}
            </div>

            {isAdmin && (
              <Link
                href="/admin/dashboard?tab=about"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#29251f] hover:bg-[#7a5235] text-white px-3.5 py-1 text-xs font-semibold transition shadow-xs"
              >
                <span>✏️</span>
                <span>Edit About Page</span>
              </Link>
            )}
          </div>

          {showHeroTagline && (
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-serif font-bold text-[#29251f] leading-tight">
              {about.heroTagline || "Thoughtful furniture, made for the way you live."}
            </h1>
          )}

          {showOverview && (
            <p className="mt-6 text-lg sm:text-xl text-[#746c62] leading-relaxed max-w-3xl">
              {about.overviewStory}
            </p>
          )}
        </div>

        {/* Highlights Bar */}
        <div className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-4 pt-8 border-t border-[#ded5c8]">
          <div className="flex items-center gap-3 p-3.5 rounded-xl bg-white border border-[#e7dccd] shadow-2xs">
            <span className="text-2xl">🪵</span>
            <div>
              <p className="text-xs font-bold text-[#3d281c]">Solid Teak & Sheesham</p>
              <p className="text-[11px] text-gray-500">100% Seasoned Hardwood</p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3.5 rounded-xl bg-white border border-[#e7dccd] shadow-2xs">
            <span className="text-2xl">📐</span>
            <div>
              <p className="text-xs font-bold text-[#3d281c]">Custom Tailoring</p>
              <p className="text-[11px] text-gray-500">Exact Room Dimensions</p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3.5 rounded-xl bg-white border border-[#e7dccd] shadow-2xs">
            <span className="text-2xl">🛡️</span>
            <div>
              <p className="text-xs font-bold text-[#3d281c]">Structural Warranty</p>
              <p className="text-[11px] text-gray-500">5-Year Guarantee</p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3.5 rounded-xl bg-white border border-[#e7dccd] shadow-2xs">
            <span className="text-2xl">🚚</span>
            <div>
              <p className="text-xs font-bold text-[#3d281c]">Pan-India Delivery</p>
              <p className="text-[11px] text-gray-500">Safe White-Glove Transit</p>
            </div>
          </div>
        </div>
      </section>

      {/* Overview & Contact Grid */}
      {(showOverview || showContacts) && (
        <section className="mx-auto max-w-7xl px-6 py-10 sm:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Brand Story */}
            {showOverview && (
              <div
                className={`${
                  showContacts ? "lg:col-span-7" : "lg:col-span-12"
                } bg-white rounded-3xl p-7 sm:p-10 border border-[#ded5c8] shadow-xs space-y-6`}
              >
                <span className="text-xs font-bold tracking-widest text-[#9a7748] uppercase">
                  Heritage & Craft
                </span>
                <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#29251f]">
                  {about.overviewHeading || `About ${about.businessName}`}
                </h2>
                <p className="text-sm sm:text-base text-[#5a5248] leading-relaxed">
                  {about.overviewStory}
                </p>
                <p className="text-sm sm:text-base text-[#5a5248] leading-relaxed">
                  From contemporary minimalist living rooms to regal handcrafted bed frames, every item is measured, carved, sanded, and inspected by experienced carpenters with a lifelong dedication to the craft.
                </p>

                {showOwner && about.ownerName && (
                  <div className="pt-6 border-t border-[#f0e6d8] flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-[#f5efe6] border border-[#ded5c8] flex items-center justify-center text-xl">
                      🪵
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#29251f]">{about.ownerName}</p>
                      <p className="text-xs text-[#8b6f47]">Founder & Master Craftsman</p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Right Column: Direct Contact Card */}
            {showContacts && (
              <div
                className={`${
                  showOverview ? "lg:col-span-5" : "lg:col-span-12"
                } bg-[#29251f] text-white rounded-3xl p-7 sm:p-9 shadow-lg space-y-6`}
              >
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-[#d8bd91]">
                    Get in touch
                  </span>
                  <h3 className="text-xl sm:text-2xl font-serif font-semibold text-white mt-1">
                    {about.contactHeading || "Contact our team."}
                  </h3>
                  <p className="text-xs text-white/70 mt-1.5 leading-relaxed">
                    Connect directly with our workshop consultants for measurements, material guidance, or order assistance.
                  </p>
                </div>

                <div className="space-y-3 pt-2">
                  {/* Phone Helpline */}
                  {about.helpline && (
                    <a
                      href={`tel:${cleanPhone}`}
                      className="flex items-center gap-3.5 p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 transition"
                    >
                      <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center text-base">
                        📞
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] text-white/60">Phone Helpline</p>
                        <p className="text-sm font-semibold text-white truncate">
                          {about.helpline}
                        </p>
                      </div>
                    </a>
                  )}

                  {/* WhatsApp Direct */}
                  {waDigits && (
                    <a
                      href={waLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3.5 p-3 rounded-2xl bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366]/30 transition"
                    >
                      <div className="w-9 h-9 rounded-xl bg-[#25D366]/20 text-[#25D366] flex items-center justify-center text-base">
                        💬
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] text-emerald-300 font-medium">WhatsApp Support</p>
                        <p className="text-sm font-semibold text-white">
                          Chat with Consultant ↗
                        </p>
                      </div>
                    </a>
                  )}

                  {/* Email */}
                  {about.email && (
                    <a
                      href={`mailto:${about.email}`}
                      className="flex items-center gap-3.5 p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 transition"
                    >
                      <div className="w-9 h-9 rounded-xl bg-blue-500/20 text-blue-300 flex items-center justify-center text-base">
                        ✉️
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] text-white/60">Official Email</p>
                        <p className="text-sm font-semibold text-white truncate">
                          {about.email}
                        </p>
                      </div>
                    </a>
                  )}

                  {/* Instagram */}
                  {about.instagram && (
                    <a
                      href={instaLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3.5 p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 transition"
                    >
                      <div className="w-9 h-9 rounded-xl bg-pink-500/20 text-pink-300 flex items-center justify-center text-base">
                        📷
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] text-white/60">Instagram Showcase</p>
                        <p className="text-sm font-semibold text-white truncate">
                          @{instaHandle}
                        </p>
                      </div>
                    </a>
                  )}

                  {/* Address */}
                  {showAddress && about.address && (
                    <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-white/5 border border-white/10">
                      <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center text-base">
                        📍
                      </div>
                      <div>
                        <p className="text-[11px] text-white/60">Workshop & Studio</p>
                        <p className="text-sm font-semibold text-white">
                          {about.address}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Philosophy Section */}
      {showPhilosophy && (
        <section className="mx-auto max-w-7xl px-6 py-10 sm:py-14">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#29251f] via-[#352f28] to-[#201d18] text-white p-8 sm:p-14 border border-white/10 shadow-xl">
          <div className="relative z-10 max-w-3xl">
            <span className="text-xs uppercase font-bold tracking-widest text-[#d8bd91]">
              Design Philosophy
            </span>
            <h2 className="text-3xl sm:text-4xl font-serif font-bold text-white mt-2 mb-6">
              {about.philosophyHeading || "Furniture for real life"}
            </h2>
            <p className="text-base sm:text-lg text-white/80 leading-relaxed font-light">
              {about.philosophy}
            </p>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-6 pt-8 border-t border-white/15">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#d8bd91]">
                  Comfort First
                </p>
                <p className="text-xs text-white/70 mt-1 leading-normal">
                  Ergonomically tuned seats, supportive headboards, and spacious dining heights.
                </p>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#d8bd91]">
                  Space Consideration
                </p>
                <p className="text-xs text-white/70 mt-1 leading-normal">
                  Designed around real apartment doors, room layouts, and daily utility.
                </p>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#d8bd91]">
                  Enduring Joinery
                </p>
                <p className="text-xs text-white/70 mt-1 leading-normal">
                  Traditional mortise-and-tenon construction that resists warping over decades.
                </p>
              </div>
            </div>
          </div>

          {/* Subtle background decoration */}
          <div className="absolute right-0 bottom-0 translate-x-12 translate-y-12 text-[#3d362e] opacity-40 text-9xl select-none pointer-events-none font-serif">
            🛋️
          </div>
        </div>
        </section>
      )}

      {/* Materials & Craftsmanship (3 Numbered Cards) */}
      {showMaterials && (
        <section className="mx-auto max-w-7xl px-6 py-10 sm:py-14">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-bold uppercase tracking-widest text-[#9a7748]">
            Standards & Quality
          </span>
          <h2 className="text-3xl sm:text-4xl font-serif font-bold text-[#29251f] mt-1.5">
            {about.materialsHeading || "Materials & craftsmanship"}
          </h2>
          <p className="text-sm text-[#746c62] mt-2">
            Every material is hand-picked to deliver beauty that holds up through years of daily life.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          {about.materials
            .filter((card) => card.title.trim() || card.text.trim())
            .map((card, idx) => (
            <article
              key={idx}
              className="rounded-3xl bg-white p-8 border border-[#ded5c8] shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
            >
              <div>
                <span className="inline-block text-2xl font-serif font-bold text-[#8b6f47] mb-4">
                  0{idx + 1}
                </span>
                <h3 className="text-xl font-serif font-semibold text-[#29251f] mb-3">
                  {card.title}
                </h3>
                <p className="text-sm text-[#5a5248] leading-relaxed">
                  {card.text}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-[#f0e6d8] flex items-center justify-between text-xs text-[#8b6f47] font-semibold">
                <span>Verified Quality</span>
                <span>✦</span>
              </div>
            </article>
          ))}
        </div>
        </section>
      )}

      {/* 5-Step Process Timeline ("From idea to your doorstep") */}
      {showProcess && (
        <section className="mx-auto max-w-7xl px-6 py-10 sm:py-16">
        <div className="bg-[#f0e7dc]/50 rounded-3xl p-6 sm:p-12 border border-[#ded5c8]">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-widest text-[#9a7748]">
              Step-by-Step Experience
            </span>
            <h2 className="text-3xl sm:text-4xl font-serif font-bold text-[#29251f] mt-1.5">
              {about.processHeading || "From idea to your doorstep"}
            </h2>
            <p className="text-sm text-[#746c62] mt-2">
              {about.processIntro ||
                "A thoughtful journey from your first conversation to delivery at home."}
            </p>
          </div>

          {/* Stepper Grid */}
          <div className="space-y-6">
            {about.processSteps.map((step, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl p-6 sm:p-8 border border-[#ded5c8] shadow-2xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                  <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#7a5235] text-white font-bold text-sm shrink-0">
                    0{idx + 1}
                  </span>

                  <div className="flex-1 space-y-2">
                    <h3 className="text-lg sm:text-xl font-serif font-bold text-[#29251f]">
                      {step.title}
                    </h3>
                    <p className="text-sm text-[#5a5248] leading-relaxed">
                      {step.text}
                    </p>

                    {/* Step 4 Special: Workshop Photos Grid */}
                    {idx === 3 && about.qualityPhotos && about.qualityPhotos.length > 0 && (
                      <div className="mt-6 pt-4 border-t border-[#f0e6d8]">
                        <p className="text-xs font-bold uppercase tracking-wider text-[#8b6f47] mb-3">
                          Workshop Quality Stages:
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {about.qualityPhotos.map((photo) => (
                            <div
                              key={photo.id}
                              className="rounded-xl overflow-hidden border border-[#ded5c8] bg-[#faf7f2] group"
                            >
                              <div className="aspect-[4/3] bg-stone-200 overflow-hidden">
                                {photo.image ? (
                                  <img
                                    src={photo.image}
                                    alt={photo.label}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-xs text-stone-400">
                                    📷 {photo.label}
                                  </div>
                                )}
                              </div>
                              <p className="p-2 text-[11px] font-medium text-center text-[#3d281c] truncate">
                                {photo.label}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        </section>
      )}

      {/* Custom Design CTA Section */}
      {showCustomDesign && (
        <section className="mx-auto max-w-7xl px-6 py-8 sm:py-12">
        <div className="rounded-3xl bg-[#29251f] text-white p-8 sm:p-14 border border-white/10 flex flex-col md:flex-row items-center justify-between gap-8 shadow-xl">
          <div className="max-w-2xl space-y-3 text-center md:text-left">
            <span className="text-xs font-bold uppercase tracking-widest text-[#d8bd91]">
              {about.customDesignHeading || "Custom Design"}
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-serif font-bold text-white">
              {about.customDesignTagline ||
                "Made for your space. Finished around your ideas."}
            </h2>
            <p className="text-sm text-white/80 leading-relaxed">
              {about.customDesignDescription ||
                "Choose the dimensions, materials and details that suit your home. Share your idea with us and we can start planning a piece around you."}
            </p>
          </div>

          <div className="shrink-0 flex flex-col sm:flex-row gap-3">
            <Link
              href="/custom-furniture"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full text-xs sm:text-sm font-semibold bg-[#d8bd91] text-[#29251f] hover:bg-white transition shadow-lg"
            >
              <span>{about.customDesignButton || "Start your custom design"}</span>
              <span>↗</span>
            </Link>
            <a
              href={waLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full text-xs sm:text-sm font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition"
            >
              <span>💬 WhatsApp Consultation</span>
            </a>
          </div>
        </div>
        </section>
      )}

      {/* Customization & Warranty (Assurance) */}
      {showAssurance && (
        <section className="mx-auto max-w-7xl px-6 py-10 sm:py-14">
        <div className="bg-white rounded-3xl p-8 sm:p-12 border border-[#ded5c8] shadow-xs">
          <div className="max-w-3xl">
            <span className="text-xs font-bold uppercase tracking-widest text-[#9a7748]">
              Trust & Guarantee
            </span>
            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#29251f] mt-1 mb-4">
              {about.assuranceHeading || "Customization & warranty"}
            </h2>
            <p className="text-sm sm:text-base text-[#5a5248] leading-relaxed mb-6">
              {about.assurance}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#f0e6d8]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#7a5235]">
                <span className="text-base text-emerald-600">✔</span>
                <span>Sample Swatches Available</span>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#7a5235]">
                <span className="text-base text-emerald-600">✔</span>
                <span>Pre-Dispatch Video Call Check</span>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#7a5235]">
                <span className="text-base text-emerald-600">✔</span>
                <span>Transit Insurance Coverage</span>
              </div>
            </div>
          </div>
        </div>
        </section>
      )}

      {/* Extra Dynamic Sections if any */}
      {about.extraSections &&
        about.extraSections.filter((s) => !s.archived).length > 0 && (
        <section className="mx-auto max-w-7xl px-6 pb-12 space-y-6">
          {about.extraSections
            .filter((s) => !s.archived)
            .map((section) => (
              <div
                key={section.id}
                className="bg-white rounded-3xl p-8 border border-[#ded5c8] shadow-xs"
              >
                <span className="text-xs font-bold uppercase tracking-widest text-[#9a7748]">
                  More to know
                </span>
                <h3 className="text-2xl font-serif font-bold text-[#29251f] mt-1 mb-3">
                  {section.title}
                </h3>
                <p className="text-sm text-[#5a5248] leading-relaxed">
                  {section.text}
                </p>
              </div>
            ))}
        </section>
      )}

      {/* Footer */}
      <footer className="border-t border-[#3c3730] bg-[#29251f] text-[#d8d0c5]">
        <div className="mx-auto max-w-7xl px-6 py-12 lg:px-8">
          <div className="grid gap-8 md:grid-cols-3">
            <div>
              <img
                src="/Gavika-new-logo.png"
                alt="Gavika Furnitech"
                className="h-20 w-auto rounded-lg object-contain"
              />
            </div>

            <div>
              <p className="font-semibold text-white">
                {about.businessName || "Gavika Furnitech"}
              </p>
              <p className="mt-2 text-sm leading-6 text-[#b5aba0]">
                Custom furniture designed and crafted around your space.
              </p>
              <div className="flex items-center gap-4 mt-4 text-xs text-[#d8bd91]">
                <Link href="/furniture" className="hover:underline">
                  Browse Designs
                </Link>
                <span>•</span>
                <Link href="/custom-furniture" className="hover:underline">
                  Custom Orders
                </Link>
                <span>•</span>
                <Link href="/about" className="hover:underline">
                  About Us
                </Link>
              </div>
            </div>

            <div>
              <p className="font-semibold text-white">Contact</p>
              {about.helpline && (
                <p className="mt-2 text-sm">{about.helpline}</p>
              )}
              {about.email && <p className="mt-1 text-sm">{about.email}</p>}
              {showAddress && about.address && (
                <p className="mt-1 text-xs text-white/60">{about.address}</p>
              )}
            </div>
          </div>

          <div className="mt-10 border-t border-white/10 pt-6 text-sm text-white/50 text-center sm:text-left">
            © 2026 {about.businessName || "Gavika Furnitech"}. All rights reserved.
          </div>
        </div>
      </footer>
    </main>
  );
}
