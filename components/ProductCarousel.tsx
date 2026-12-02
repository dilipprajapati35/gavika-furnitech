"use client";

import ProductCard, { ProductCardItem } from "@/components/ProductCard";
import { useMemo, useRef, useState } from "react";

interface ProductCarouselProps {
  products: ProductCardItem[];
  loading?: boolean;
  onView: (product: ProductCardItem, activeIndex: number) => void;
  onBuyNow: (product: ProductCardItem) => void;
  onShare: (product: ProductCardItem) => void;
}

export default function ProductCarousel({
  products,
  loading = false,
  onView,
  onBuyNow,
  onShare,
}: ProductCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");

  const availableCategories = useMemo(() => {
    const cats = new Set<string>(["All"]);
    for (const p of products) {
      if (p.category?.trim()) cats.add(p.category.trim());
    }
    return Array.from(cats);
  }, [products]);

  const displayedProducts = useMemo(() => {
    if (selectedCategory === "All") return products;
    return products.filter(
      (p) =>
        p.category?.trim().toLowerCase() === selectedCategory.trim().toLowerCase()
    );
  }, [products, selectedCategory]);

  const scrollCards = (dir: "left" | "right") => {
    if (!trackRef.current) return;
    const step = Math.min(trackRef.current.clientWidth * 0.85, 760);
    trackRef.current.scrollBy({
      left: dir === "left" ? -step : step,
      behavior: "smooth",
    });
  };

  return (
    <div className="space-y-7">
      {/* Category Quick Filter Pills + Carousel Arrows */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-2 px-2 sm:mx-0 sm:px-0">
          {availableCategories.map((cat) => {
            const isSelected = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  if (trackRef.current) {
                    trackRef.current.scrollTo({ left: 0, behavior: "smooth" });
                  }
                }}
                className={`inline-flex items-center rounded-full px-4.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                  isSelected
                    ? "bg-[#29251f] text-white shadow-sm"
                    : "bg-white text-[#3d281c] hover:bg-[#efe8dc] border border-[#e2d6c5]"
                }`}
              >
                <span>{cat === "All" ? "All Featured" : cat}</span>
              </button>
            );
          })}
        </div>

        {/* Carousel Controls */}
        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => scrollCards("left")}
            aria-label="Previous featured products"
            className="h-10 w-10 rounded-full border border-[#d8c7b3] bg-white hover:bg-[#3d281c] hover:text-white text-[#3d281c] flex items-center justify-center text-lg transition shadow-2xs cursor-pointer"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => scrollCards("right")}
            aria-label="Next featured products"
            className="h-10 w-10 rounded-full border border-[#d8c7b3] bg-white hover:bg-[#3d281c] hover:text-white text-[#3d281c] flex items-center justify-center text-lg transition shadow-2xs cursor-pointer"
          >
            ›
          </button>
        </div>
      </div>

      {/* Track */}
      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="rounded-2xl bg-[#eee8de] animate-pulse h-96 border border-[#e2dbcf]"
            />
          ))}
        </div>
      ) : displayedProducts.length === 0 ? (
        <div className="text-center py-14 bg-white rounded-3xl border border-[#e7dccd]">
          <p className="text-gray-500 text-sm">
            No designs published in this category yet.
          </p>
        </div>
      ) : (
        <div className="relative">
          <div
            ref={trackRef}
            className="flex gap-6 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-4 -mx-2 px-2 scroll-smooth"
          >
            {displayedProducts.map((product) => (
              <div
                key={product.id || product.name}
                className="snap-start shrink-0 w-[85vw] sm:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)] flex"
              >
                <div className="w-full">
                  <ProductCard
                    product={product}
                    onView={(activeIndex) => onView(product, activeIndex)}
                    onBuyNow={() => onBuyNow(product)}
                    onShare={() => onShare(product)}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
