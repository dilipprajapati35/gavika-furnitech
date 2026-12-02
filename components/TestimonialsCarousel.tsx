"use client";

import { useEffect, useState } from "react";

interface Testimonial {
  id: string;
  name: string;
  city: string;
  project: string;
  quote: string;
  rating: number;
}

const TESTIMONIALS: Testimonial[] = [
  {
    id: "t1",
    name: "Raghavendra Singh",
    city: "Udaipur, Rajasthan",
    project: "Custom Solid Teak King Bed",
    quote:
      "Gavika customized the storage height and headboard carving to match our bedroom paneling. The joinery finish looks truly heirloom-grade.",
    rating: 5,
  },
  {
    id: "t2",
    name: "Meera & Siddharth Jain",
    city: "Jaipur, Rajasthan",
    project: "6-Seater Marble & Sheesham Dining",
    quote:
      "We loved getting workshop progress photos and a video check right before dispatch. Packaging was airtight and delivery arrived right on schedule.",
    rating: 5,
  },
  {
    id: "t3",
    name: "Neha Kulkarni",
    city: "Mumbai, Maharashtra",
    project: "Royal Teal L-Shape Living Sofa",
    quote:
      "Fabric swatches helped us pick the exact shade for our apartment light. Deep cushions, sturdy base, and very responsive WhatsApp support.",
    rating: 5,
  },
  {
    id: "t4",
    name: "Dr. Arvind Patel",
    city: "Ahmedabad, Gujarat",
    project: "Executive Study Desk & Bookshelf",
    quote:
      "Every corner was rounded smoothly and cable routing was built exactly where I asked. Feels miles ahead of mass-produced flat-pack boards.",
    rating: 5,
  },
];

export default function TestimonialsCarousel() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActive((prev) => (prev + 1) % TESTIMONIALS.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [paused]);

  const current = TESTIMONIALS[active];

  return (
    <section
      className="mx-auto max-w-7xl px-6 py-16 lg:px-8"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="rounded-[2rem] bg-white border border-[#ded5c8] p-7 sm:p-12 shadow-[0_18px_45px_-20px_rgba(41,37,31,0.12)]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-[#f0e6d8]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#8b5e3c]">
              Client Stories
            </p>
            <h2 className="mt-1.5 text-3xl sm:text-4xl font-serif font-semibold text-[#29251f]">
              Crafted for Real Indian Homes
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setActive(
                  (prev) => (prev - 1 + TESTIMONIALS.length) % TESTIMONIALS.length
                )
              }
              aria-label="Previous testimonial"
              className="h-10 w-10 rounded-full border border-[#d8c7b3] bg-[#faf7f2] hover:bg-[#3d281c] hover:text-white text-[#3d281c] flex items-center justify-center text-lg transition cursor-pointer"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() =>
                setActive((prev) => (prev + 1) % TESTIMONIALS.length)
              }
              aria-label="Next testimonial"
              className="h-10 w-10 rounded-full border border-[#d8c7b3] bg-[#faf7f2] hover:bg-[#3d281c] hover:text-white text-[#3d281c] flex items-center justify-center text-lg transition cursor-pointer"
            >
              ›
            </button>
          </div>
        </div>

        {/* Active Spotlight + Selector Stack */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-8 items-center">
          <div className="lg:col-span-7 space-y-5 relative">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 text-[#8b5e3c]">
                {Array.from({ length: current.rating }).map((_, idx) => (
                  <svg key={idx} className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                  </svg>
                ))}
              </div>
              <span className="h-1 w-1 rounded-full bg-[#d8c7b3]" />
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b5e3c]">
                Verified Studio Build
              </span>
            </div>

            <blockquote className="font-serif text-xl sm:text-2xl lg:text-[1.65rem] leading-relaxed text-[#29251f]">
              <span className="text-[#d8bd91] font-serif text-4xl leading-none mr-1 select-none">
                &ldquo;
              </span>
              {current.quote}
              <span className="text-[#d8bd91] font-serif text-4xl leading-none ml-1 select-none">
                &rdquo;
              </span>
            </blockquote>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3">
              <div>
                <p className="font-semibold text-base text-[#29251f]">
                  {current.name}
                </p>
                <p className="text-xs text-[#746c62]">{current.city}</p>
              </div>

              <span className="inline-flex items-center gap-2 rounded-full bg-[#faf7f2] border border-[#e7dccd] px-4 py-1.5 text-xs font-semibold text-[#7a5235]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#8b5e3c]" />
                <span>{current.project}</span>
              </span>
            </div>
          </div>

          {/* Interactive Selector Stack */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
            {TESTIMONIALS.map((item, idx) => {
              const isSelected = idx === active;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActive(idx)}
                  className={`text-left p-4 rounded-2xl border transition cursor-pointer ${
                    isSelected
                      ? "bg-[#221d17] text-white border-[#221d17] shadow-md"
                      : "bg-[#faf7f2] hover:bg-[#f0e7dc] text-[#29251f] border-[#e7dccd]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold truncate">{item.name}</p>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                        isSelected ? "text-[#d8bd91]" : "text-[#8b5e3c]"
                      }`}
                    >
                      {item.city.split(",")[0]}
                    </span>
                  </div>
                  <p
                    className={`text-xs mt-0.5 truncate ${
                      isSelected ? "text-white/75" : "text-[#746c62]"
                    }`}
                  >
                    {item.project}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
