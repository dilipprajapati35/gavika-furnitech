"use client";

import Link from "next/link";
import { useRef } from "react";

interface RoomSpace {
  name: string;
  subtitle: string;
  categoryQuery: string;
  href: string;
  image: string;
  code: string;
}

const ROOM_SPACES: RoomSpace[] = [
  {
    name: "Living Room Sofas",
    subtitle: "L-Shaped, Chesterfield & Lounge",
    categoryQuery: "Sofa",
    href: "/furniture?category=Sofa",
    image:
      "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80",
    code: "01",
  },
  {
    name: "Master Bedrooms",
    subtitle: "Carved & Storage King Beds",
    categoryQuery: "Bed",
    href: "/furniture?category=Bed",
    image:
      "https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=800&q=80",
    code: "02",
  },
  {
    name: "Dining & Gatherings",
    subtitle: "4, 6 & 8 Seater Dining Sets",
    categoryQuery: "Dining Table",
    href: "/furniture?category=Dining%20Table",
    image:
      "https://images.unsplash.com/photo-1577140917170-285929fb55b7?auto=format&fit=crop&w=800&q=80",
    code: "03",
  },
  {
    name: "Wardrobes & Closets",
    subtitle: "Sliding & Hinged Storage",
    categoryQuery: "Wardrobe",
    href: "/furniture?category=Wardrobe",
    image:
      "https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=800&q=80",
    code: "04",
  },
  {
    name: "TV & Media Units",
    subtitle: "Minimalist Wall Consoles",
    categoryQuery: "TV Unit",
    href: "/furniture?category=TV%20Unit",
    image:
      "https://images.unsplash.com/photo-1593062096033-9a26b09da705?auto=format&fit=crop&w=800&q=80",
    code: "05",
  },
  {
    name: "Office & Study",
    subtitle: "Executive Desks & Bookcases",
    categoryQuery: "Office",
    href: "/furniture?category=Office",
    image:
      "https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?auto=format&fit=crop&w=800&q=80",
    code: "06",
  },
  {
    name: "Bespoke Custom",
    subtitle: "Built to Exact Dimensions",
    categoryQuery: "Custom",
    href: "/custom-furniture",
    image:
      "https://images.unsplash.com/photo-1538688525198-9b88f6f53126?auto=format&fit=crop&w=800&q=80",
    code: "07",
  },
];

interface RoomCategoryCarouselProps {
  categoryCounts?: Record<string, number>;
}

export default function RoomCategoryCarousel({
  categoryCounts = {},
}: RoomCategoryCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollByAmount = (dir: "left" | "right") => {
    if (!scrollRef.current) return;
    const step = Math.min(scrollRef.current.clientWidth * 0.75, 520);
    scrollRef.current.scrollBy({
      left: dir === "left" ? -step : step,
      behavior: "smooth",
    });
  };

  const getCountForSpace = (query: string): number | null => {
    const q = query.toLowerCase();
    let sum = 0;
    for (const [cat, count] of Object.entries(categoryCounts)) {
      if (cat.toLowerCase().includes(q)) {
        sum += count;
      }
    }
    return sum > 0 ? sum : null;
  };

  return (
    <section className="mx-auto max-w-7xl px-6 py-14 lg:px-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#8b5e3c]">
            Curated Spaces
          </p>
          <h2 className="mt-1.5 text-3xl sm:text-4xl font-serif font-semibold text-[#29251f]">
            Shop by Room &amp; Silhouette
          </h2>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => scrollByAmount("left")}
            aria-label="Scroll spaces left"
            className="h-10 w-10 rounded-full border border-[#d8c7b3] bg-white hover:bg-[#3d281c] hover:text-white text-[#3d281c] flex items-center justify-center text-lg transition shadow-2xs cursor-pointer"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => scrollByAmount("right")}
            aria-label="Scroll spaces right"
            className="h-10 w-10 rounded-full border border-[#d8c7b3] bg-white hover:bg-[#3d281c] hover:text-white text-[#3d281c] flex items-center justify-center text-lg transition shadow-2xs cursor-pointer"
          >
            ›
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex gap-5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-3 -mx-2 px-2"
      >
        {ROOM_SPACES.map((space) => {
          const count = getCountForSpace(space.categoryQuery);
          return (
            <Link
              key={space.name}
              href={space.href}
              className="group relative snap-start shrink-0 w-64 sm:w-72 rounded-2xl overflow-hidden border border-[#e4d8c8] bg-white shadow-[0_6px_24px_-10px_rgba(41,37,31,0.12)] hover:shadow-[0_18px_38px_-14px_rgba(41,37,31,0.22)] transition-all duration-300 hover:-translate-y-1"
            >
              <div className="relative aspect-[4/3.1] overflow-hidden bg-[#efe8dc]">
                <img
                  src={space.image}
                  alt={space.name}
                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#16120e]/85 via-[#16120e]/25 to-transparent" />

                <span className="absolute top-3.5 left-3.5 rounded-full bg-black/50 backdrop-blur-md border border-white/15 px-2.5 py-0.5 text-[10px] font-mono text-[#d8bd91] tracking-widest">
                  {space.code}
                </span>

                {count !== null && (
                  <span className="absolute top-3.5 right-3.5 rounded-full bg-white/95 backdrop-blur-sm text-[#29251f] px-2.5 py-0.5 text-[10px] font-semibold shadow-sm">
                    {count} {count === 1 ? "design" : "designs"}
                  </span>
                )}

                <div className="absolute bottom-3.5 left-4 right-4 text-white flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-serif text-lg font-bold leading-snug group-hover:text-[#d8bd91] transition truncate">
                      {space.name}
                    </h3>
                    <p className="text-[11px] text-white/75 mt-0.5 truncate">
                      {space.subtitle}
                    </p>
                  </div>
                  <span className="h-7 w-7 rounded-full bg-white/15 group-hover:bg-[#d8bd91] group-hover:text-[#29251f] flex items-center justify-center text-xs transition shrink-0">
                    ↗
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
