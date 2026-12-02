"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

interface HeroSlide {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  href: string;
  image: string;
  badge: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: "living",
    tag: "Living Spaces • Solid Teak & Upholstered",
    title: "Royal Lounging Sofas",
    subtitle: "Plush deep-seated luxury built on kiln-dried hardwood frames.",
    ctaLabel: "Explore Sofas",
    href: "/furniture?category=Sofa",
    image:
      "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=1200&q=85",
    badge: "Up to 22% Off",
  },
  {
    id: "bedroom",
    tag: "Master Suites • Hand-Carved Headboards",
    title: "Heirloom Solid Wood Beds",
    subtitle: "Designed for serene rest with concealed hydraulic storage options.",
    ctaLabel: "Explore Beds",
    href: "/furniture?category=Bed",
    image:
      "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=85",
    badge: "Custom Sizing",
  },
  {
    id: "dining",
    tag: "Gathering Tables • Sheesham & Marble Tops",
    title: "Warm Family Dining Sets",
    subtitle: "Crafted for unforgettable dinners and decades of memories.",
    ctaLabel: "Explore Dining",
    href: "/furniture?category=Dining%20Table",
    image:
      "https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=1200&q=85",
    badge: "Bestseller Collection",
  },
  {
    id: "bespoke",
    tag: "Bespoke Studio • Your Vision & Dimensions",
    title: "Tailored Custom Furniture",
    subtitle: "Send your room layout or inspiration photo for an exact artisan build.",
    ctaLabel: "Start Custom Build",
    href: "/custom-furniture",
    image:
      "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=85",
    badge: "Free Consultation",
  },
];

export default function HeroShowcaseCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4800);
    return () => clearInterval(timer);
  }, [paused]);

  const activeSlide = HERO_SLIDES[activeIndex];

  return (
    <div
      className="relative w-full max-w-xl mx-auto lg:max-w-none"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const diff = touchStartX.current - e.changedTouches[0].clientX;
        if (Math.abs(diff) > 40) {
          setActiveIndex((prev) =>
            diff > 0
              ? (prev + 1) % HERO_SLIDES.length
              : (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length
          );
        }
        touchStartX.current = null;
      }}
    >
      {/* Main Frame */}
      <div className="relative aspect-[4/4.3] sm:aspect-[4/3.6] w-full overflow-hidden rounded-[2rem] border border-[#ded5c8] bg-[#241e18] shadow-2xl">
        {HERO_SLIDES.map((slide, idx) => (
          <div
            key={slide.id}
            className={`absolute inset-0 transition-opacity duration-700 ease-out ${
              idx === activeIndex ? "opacity-100 z-10" : "opacity-0 z-0 pointer-events-none"
            }`}
          >
            <img
              src={slide.image}
              alt={slide.title}
              className={`h-full w-full object-cover ${
                idx === activeIndex ? "animate-subtle-zoom" : ""
              }`}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#181410]/90 via-[#181410]/30 to-transparent" />
          </div>
        ))}

        {/* Top Left Floating Trust Pill */}
        <div className="absolute top-4 left-4 right-4 z-20 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 backdrop-blur-md px-3.5 py-1.5 text-[11px] font-semibold text-[#3d281c] shadow-md">
            <span className="h-2 w-2 rounded-full bg-emerald-600 animate-pulse" />
            <span>{activeSlide.badge}</span>
          </span>

          <span className="rounded-full bg-black/55 backdrop-blur-md px-3 py-1 text-[11px] font-mono text-white/90 border border-white/15">
            0{activeIndex + 1} / 0{HERO_SLIDES.length}
          </span>
        </div>

        {/* Navigation Arrows */}
        <button
          type="button"
          onClick={() =>
            setActiveIndex(
              (prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length
            )
          }
          aria-label="Previous showcase slide"
          className="absolute left-3.5 top-1/2 -translate-y-1/2 z-20 h-10 w-10 rounded-full bg-black/45 hover:bg-black/80 text-white backdrop-blur-md border border-white/20 flex items-center justify-center text-lg transition cursor-pointer active:scale-95"
        >
          ‹
        </button>

        <button
          type="button"
          onClick={() =>
            setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length)
          }
          aria-label="Next showcase slide"
          className="absolute right-3.5 top-1/2 -translate-y-1/2 z-20 h-10 w-10 rounded-full bg-black/45 hover:bg-black/80 text-white backdrop-blur-md border border-white/20 flex items-center justify-center text-lg transition cursor-pointer active:scale-95"
        >
          ›
        </button>

        {/* Bottom Glassmorphic Info Overlay */}
        <div className="absolute bottom-4 left-4 right-4 z-20 rounded-2xl bg-[#1a1612]/80 backdrop-blur-md border border-white/15 p-4 sm:p-5 text-white shadow-xl">
          <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.18em] text-[#d8bd91]">
            {activeSlide.tag}
          </p>

          <div className="mt-1.5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-white leading-snug">
                {activeSlide.title}
              </h2>
              <p className="text-xs text-white/75 mt-1 line-clamp-2">
                {activeSlide.subtitle}
              </p>
            </div>

            <Link
              href={activeSlide.href}
              className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#d8bd91] hover:bg-white text-[#241e18] px-4 py-2 text-xs font-bold transition shadow-sm"
            >
              <span>{activeSlide.ctaLabel}</span>
              <span>→</span>
            </Link>
          </div>

          {/* Slide Progress Dots */}
          <div className="mt-3.5 flex items-center gap-1.5">
            {HERO_SLIDES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Show ${s.title}`}
                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                  idx === activeIndex
                    ? "w-8 bg-[#d8bd91]"
                    : "w-2 bg-white/35 hover:bg-white/60"
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Subtle Decorative Frame Accent Behind */}
      <div className="hidden sm:block absolute -z-10 -bottom-4 -right-4 w-full h-full rounded-[2rem] border border-[#d9c4aa]/80 bg-[#efe8dc]/50" />
    </div>
  );
}
