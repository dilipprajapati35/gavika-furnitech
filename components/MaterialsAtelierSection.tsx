"use client";

import Link from "next/link";
import { useState } from "react";

interface FinishOption {
  id: string;
  name: string;
  origin: string;
  tone: string;
  swatchGradient: string;
  grainNote: string;
  bestFor: string;
  careNote: string;
  previewImage: string;
}

const FINISH_OPTIONS: FinishOption[] = [
  {
    id: "burma-teak",
    name: "Burma Teak",
    origin: "Seasoned Hardwood • Matte Natural",
    tone: "Warm Golden Honey",
    swatchGradient:
      "radial-gradient(circle at 30% 30%, #c89b65, #9a6c3b 55%, #6e4823)",
    grainNote:
      "Rich natural oil content with tight straight grain that deepens to an heirloom patina over decades.",
    bestFor: "Master Bed Frames, Carved Headboards & Statement Dining Tables",
    careNote: "Wipe gently with a dry cotton cloth; wax polish once a year.",
    previewImage:
      "https://images.unsplash.com/photo-1538688525198-9b88f6f53126?auto=format&fit=crop&w=1000&q=85",
  },
  {
    id: "sheesham",
    name: "Indian Sheesham",
    origin: "Kiln-Dried Rosewood • Satin Finish",
    tone: "Deep Chestnut Amber",
    swatchGradient:
      "radial-gradient(circle at 30% 30%, #9b6444, #6c3e26 58%, #472515)",
    grainNote:
      "Dramatic interlocking figure and high density give every tabletop and console one-of-a-kind visual warmth.",
    bestFor: "Dining Tables, Media Consoles, Wardrobes & Study Desks",
    careNote: "Protected with dual-coat water-resistant matte lacquer.",
    previewImage:
      "https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=1000&q=85",
  },
  {
    id: "walnut",
    name: "Smoked Walnut",
    origin: "Architectural Veneer & Solid Frame",
    tone: "Muted Espresso Umber",
    swatchGradient:
      "radial-gradient(circle at 30% 30%, #6f5646, #473429 58%, #281c15)",
    grainNote:
      "Low-sheen dark espresso finish calibrated for contemporary apartments and clean architectural lines.",
    bestFor: "Minimalist Beds, Floating TV Units & Executive Home Offices",
    careNote: "Scratch-resistant PU seal; avoid direct harsh solvents.",
    previewImage:
      "https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=1000&q=85",
  },
  {
    id: "velvet-linen",
    name: "Belgian Linen & Velvet",
    origin: "Performance Upholstery • High Martindale",
    tone: "Ivory Boucle, Teal & Warm Taupe",
    swatchGradient:
      "radial-gradient(circle at 30% 30%, #d9cfc2, #b4a38f 58%, #7f6f5d)",
    grainNote:
      "Breathable high-weave fabrics paired with 40-density HR foam for sink-in comfort without sagging.",
    bestFor: "L-Shaped Living Sofas, Upholstered Headboards & Lounge Chairs",
    careNote: "Stain-resistant protective treatment; gentle vacuum cleaning.",
    previewImage:
      "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=1000&q=85",
  },
];

export default function MaterialsAtelierSection() {
  const [selectedId, setSelectedId] = useState<string>(FINISH_OPTIONS[0].id);
  const activeFinish =
    FINISH_OPTIONS.find((f) => f.id === selectedId) || FINISH_OPTIONS[0];

  return (
    <section className="mx-auto max-w-7xl px-6 py-16 lg:py-20 lg:px-8">
      <div className="rounded-[2rem] border border-[#ded5c8] bg-white overflow-hidden shadow-[0_20px_50px_-20px_rgba(41,37,31,0.12)]">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Column: Visual Material Frame */}
          <div className="lg:col-span-6 relative min-h-[300px] sm:min-h-[380px] bg-[#241e18] overflow-hidden">
            <img
              key={activeFinish.id}
              src={activeFinish.previewImage}
              alt={activeFinish.name}
              className="absolute inset-0 h-full w-full object-cover animate-subtle-zoom"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1a1511]/90 via-[#1a1511]/25 to-transparent" />

            <div className="absolute top-5 left-5">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/95 backdrop-blur-md px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#3d281c] shadow-sm">
                <span
                  className="h-2.5 w-2.5 rounded-full border border-black/15"
                  style={{ background: activeFinish.swatchGradient }}
                />
                <span>Atelier Material Sample</span>
              </span>
            </div>

            <div className="absolute bottom-6 left-6 right-6 text-white">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#d8bd91] font-semibold">
                {activeFinish.origin}
              </p>
              <h3 className="font-serif text-2xl sm:text-3xl font-semibold mt-1">
                {activeFinish.name}
              </h3>
              <p className="text-xs text-white/80 mt-1.5 max-w-md leading-relaxed">
                Tone: {activeFinish.tone}
              </p>
            </div>
          </div>

          {/* Right Column: Interactive Swatch Selector & Specs */}
          <div className="lg:col-span-6 p-7 sm:p-11 lg:p-12 flex flex-col justify-between space-y-7">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#8b5e3c]">
                Material Library
              </p>
              <h2 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#29251f] leading-tight">
                Crafted in Honest Woods &amp; Textiles
              </h2>
              <p className="mt-3 text-sm text-[#625b52] leading-relaxed">
                Select a signature wood grain or upholstery finish below to inspect how we tailor every piece to your interiors.
              </p>

              {/* Swatch Pills */}
              <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {FINISH_OPTIONS.map((finish) => {
                  const isActive = finish.id === activeFinish.id;
                  return (
                    <button
                      key={finish.id}
                      type="button"
                      onClick={() => setSelectedId(finish.id)}
                      className={`group flex flex-col items-center gap-2 rounded-2xl p-3 border text-center transition cursor-pointer ${
                        isActive
                          ? "bg-[#29251f] text-white border-[#29251f] shadow-md"
                          : "bg-[#faf7f2] hover:bg-[#f0e7dc] text-[#29251f] border-[#e7dccd]"
                      }`}
                    >
                      <span
                        className={`h-8 w-8 rounded-full shadow-inner border ${
                          isActive ? "border-white/50 ring-2 ring-[#d8bd91]" : "border-black/15"
                        }`}
                        style={{ background: finish.swatchGradient }}
                      />
                      <span className="text-[11px] font-semibold leading-tight">
                        {finish.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Specification Breakdown */}
            <div className="rounded-2xl bg-[#faf7f2] border border-[#e7dccd] p-5 space-y-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8b5e3c]">
                  Character &amp; Finish
                </p>
                <p className="text-xs sm:text-sm text-[#3d352c] mt-1 leading-relaxed">
                  {activeFinish.grainNote}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#e7dccd]">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8b5e3c]">
                    Recommended For
                  </p>
                  <p className="text-xs text-[#3d352c] font-medium mt-0.5 leading-snug">
                    {activeFinish.bestFor}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8b5e3c]">
                    Surface Protection
                  </p>
                  <p className="text-xs text-[#3d352c] font-medium mt-0.5 leading-snug">
                    {activeFinish.careNote}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <Link
                href="/custom-furniture"
                className="inline-flex items-center gap-2 rounded-full bg-[#29251f] hover:bg-[#7a5235] text-white px-6 py-3 text-xs sm:text-sm font-semibold transition shadow-sm"
              >
                <span>Request Custom Finish</span>
                <span>→</span>
              </Link>
              <Link
                href="/about"
                className="text-xs font-semibold text-[#7a5235] hover:text-[#29251f] underline underline-offset-4 transition"
              >
                Read Craftsmanship Standards
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
