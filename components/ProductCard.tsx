"use client";

import { useRef, useState } from "react";
import {
  calculateDiscount,
  extractProductImages,
  formatPrice,
} from "@/utils/product-images";

export type ProductCardItem = {
  id: string;
  name: string;
  category: string;
  description?: string | null;
  price: string;
  mrp?: string | null;
  image?: string | null;
  image_url?: string | null;
  images?: string[] | null;
};

interface ProductCardProps {
  product: ProductCardItem;
  onView: (index: number) => void;
  onBuyNow: () => void;
  onShare?: (product: ProductCardItem) => void;
}

export default function ProductCard({
  product,
  onView,
  onBuyNow,
  onShare,
}: ProductCardProps) {
  const allImages = extractProductImages(product);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const displayImages =
    allImages.length > 0
      ? allImages
      : ([product.image_url, product.image].filter(Boolean) as string[]);

  const currentImageUrl =
    displayImages[activeImageIndex] ||
    (product.image_url && typeof product.image_url === "string"
      ? product.image_url
      : null) ||
    (product.image && typeof product.image === "string" ? product.image : null);

  const imageError = Boolean(currentImageUrl && failedImageUrl === currentImageUrl);

  const priceData = formatPrice(product.price);
  const discountData = calculateDiscount(product.price, product.mrp);

  return (
    <article
      id={`product-${product.id}`}
      className="group rounded-2xl bg-white border border-[#e4d8c8] hover:border-[#b8956e] overflow-hidden shadow-[0_4px_20px_-6px_rgba(41,37,31,0.08)] hover:shadow-[0_18px_40px_-12px_rgba(41,37,31,0.18)] hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between"
    >
      <div>
        {/* Image Display with Click to View Modal */}
        <div
          onClick={() => onView(activeImageIndex)}
          onTouchStart={(e) => {
            touchStartRef.current = {
              x: e.touches[0].clientX,
              y: e.touches[0].clientY,
            };
          }}
          onTouchEnd={(e) => {
            if (!touchStartRef.current || displayImages.length <= 1) return;
            const diffX = touchStartRef.current.x - e.changedTouches[0].clientX;
            const diffY = touchStartRef.current.y - e.changedTouches[0].clientY;
            if (Math.abs(diffX) > 30 && Math.abs(diffX) > Math.abs(diffY)) {
              if (diffX > 0) {
                setActiveImageIndex((prev) => (prev + 1) % displayImages.length);
              } else {
                setActiveImageIndex(
                  (prev) => (prev - 1 + displayImages.length) % displayImages.length
                );
              }
            }
            touchStartRef.current = null;
          }}
          className="relative aspect-[4/3] bg-[#f5efe6] overflow-hidden select-none cursor-pointer group/img touch-pan-y"
          title="Click to view full photo and details"
        >
          {currentImageUrl && !imageError ? (
            <img
              src={currentImageUrl}
              alt={product.name}
              className="w-full h-full object-cover group-hover/img:scale-105 transition-transform duration-500 ease-out"
              onError={() => setFailedImageUrl(currentImageUrl || null)}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#f6f1e9] via-[#f1e9dc] to-[#e8dccb] text-[#7a5235] p-6 select-none relative">
              <div
                className="absolute inset-0 opacity-[0.06]"
                style={{
                  backgroundImage:
                    "radial-gradient(#3d281c 1px, transparent 1px)",
                  backgroundSize: "16px 16px",
                }}
              />
              <div className="relative z-10 flex flex-col items-center text-center">
                <div className="w-12 h-12 rounded-full bg-white/95 border border-[#d8c7b3] flex items-center justify-center shadow-sm mb-3 text-[#7a5235]">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2L2 7l10 5 10-5-10-5z" />
                    <path d="M2 17l10 5 10-5" />
                    <path d="M2 12l10 5 10-5" />
                  </svg>
                </div>
                <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#5a3927]">
                  Studio Design Blueprint
                </span>
                <span className="text-[10px] text-[#8b6f47] mt-1">
                  Tap to inspect &amp; customize
                </span>
              </div>
            </div>
          )}

          {/* Category Badge */}
          <span className="absolute top-3 left-3 rounded-full bg-white/95 backdrop-blur-md px-3 py-1 text-[11px] font-semibold tracking-wide text-[#3d281c] shadow-xs border border-stone-200/60 pointer-events-none z-10">
            {product.category}
          </span>

          {/* Photo Count Pill */}
          {displayImages.length > 1 && (
            <span className="absolute top-3 right-12 rounded-full bg-black/70 backdrop-blur-md text-white px-2.5 py-1 text-[11px] font-medium flex items-center gap-1.5 shadow-md pointer-events-none z-10">
              <svg className="w-3 h-3 text-[#d8bd91]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
              <span>{displayImages.length}</span>
            </span>
          )}

          {/* Share Button (Top Right) */}
          {onShare && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onShare(product);
              }}
              className="absolute top-3 right-3 z-20 h-8 w-8 rounded-full bg-white/95 hover:bg-white text-[#3d281c] hover:text-[#8b5e3c] flex items-center justify-center shadow-md backdrop-blur-xs transition duration-150 active:scale-95 cursor-pointer border border-stone-200/50"
              title="Share this product"
              aria-label="Share product"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
              </svg>
            </button>
          )}

          {/* Hover to view overlay */}
          <div className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 group-hover/img:opacity-100 transition-opacity duration-200 pointer-events-none">
            <span className="rounded-full bg-white/95 backdrop-blur-xs px-4 py-1.5 text-xs font-semibold text-[#3d281c] shadow-md flex items-center gap-1.5">
              <svg className="w-3.5 h-3.5 text-[#7a5235]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <span>
                {displayImages.length > 1
                  ? `View all ${displayImages.length} photos`
                  : "Quick View"}
              </span>
            </span>
          </div>

          {/* Interactive Prev/Next for Multiple Images */}
          {displayImages.length > 1 && (
            <div className="absolute bottom-2.5 inset-x-2 flex items-center justify-between pointer-events-none z-10">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImageIndex((prev) =>
                    prev === 0 ? displayImages.length - 1 : prev - 1
                  );
                }}
                className="pointer-events-auto h-7 w-7 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center transition backdrop-blur-xs text-sm active:scale-95 shadow cursor-pointer"
                title="Previous photo"
                aria-label="Previous photo"
              >
                ‹
              </button>

              <div className="flex items-center gap-1 bg-black/50 backdrop-blur-xs px-2 py-1 rounded-full">
                {displayImages.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveImageIndex(idx);
                    }}
                    className={`pointer-events-auto transition-all cursor-pointer ${
                      idx === activeImageIndex
                        ? "w-4 h-1.5 rounded-full bg-white"
                        : "w-1.5 h-1.5 rounded-full bg-white/50 hover:bg-white/80"
                    }`}
                    aria-label={`Go to photo ${idx + 1}`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImageIndex((prev) =>
                    prev === displayImages.length - 1 ? 0 : prev + 1
                  );
                }}
                className="pointer-events-auto h-7 w-7 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center transition backdrop-blur-xs text-sm active:scale-95 shadow cursor-pointer"
                title="Next photo"
                aria-label="Next photo"
              >
                ›
              </button>
            </div>
          )}
        </div>

        {/* Content Details */}
        <div className="p-5">
          {/* Price & SKU snippet Row (Upper Side) */}
          <div className="flex items-center justify-between gap-2 mb-2">
            {priceData.isBadge ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#fbf5ed] text-[#7a5235] border border-[#e7dccd]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#8b5e3c]" />
                <span>{priceData.text}</span>
              </span>
            ) : (
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-xl font-serif font-bold text-[#3d281c] tracking-tight">
                  {priceData.text}
                </span>

                {discountData.hasDiscount && (
                  <>
                    <span className="text-xs text-stone-400 line-through font-normal">
                      {discountData.formattedMrp}
                    </span>
                    <span className="text-[11px] font-semibold text-[#8b5e3c] bg-[#fbf5ed] border border-[#e7dccd] px-2 py-0.5 rounded-md shadow-2xs">
                      {discountData.percent}% off
                    </span>
                  </>
                )}
              </div>
            )}

            {product.id && (
              <span className="text-[11px] font-mono text-gray-400 bg-gray-50 px-2 py-0.5 rounded border border-gray-100 shrink-0">
                #{product.id.slice(0, 6)}
              </span>
            )}
          </div>

          {/* Product Name */}
          <h4
            onClick={() => onView(activeImageIndex)}
            className="font-serif font-semibold text-[#3d281c] text-base leading-snug line-clamp-2 min-h-[2.75rem] group-hover:text-[#7a5235] hover:underline cursor-pointer transition"
            title={`Click to view details for ${product.name}`}
          >
            {product.name}
          </h4>

          {/* Description */}
          <p className="text-xs sm:text-sm text-gray-500 mt-1.5 line-clamp-2 min-h-[2.5rem] leading-relaxed">
            {product.description || "No description provided."}
          </p>
        </div>
      </div>

      {/* Action Footer */}
      <div className="px-5 py-3.5 bg-[#faf7f2]/80 border-t border-[#f0e6d8] flex items-center gap-2 mt-auto">
        <button
          type="button"
          onClick={() => onView(activeImageIndex)}
          className="inline-flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-xl text-xs font-semibold text-[#3d281c] bg-white hover:bg-[#f5efe6] border border-[#d8c7b3] transition duration-150 active:scale-98 shadow-2xs cursor-pointer"
          title="View product photos and details"
        >
          <svg className="w-3.5 h-3.5 text-[#7a5235]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <span>View</span>
        </button>

        <a
          href={`/custom-furniture?design=${encodeURIComponent(product.id)}`}
          className="flex-1 inline-flex items-center justify-center py-2 px-3 rounded-xl text-xs font-semibold text-[#5a3927] bg-white hover:bg-[#f5efe6] border border-[#d8c7b3] transition duration-150 active:scale-98 shadow-2xs text-center"
        >
          Custom
        </a>

        <button
          type="button"
          onClick={onBuyNow}
          className="flex-1 inline-flex items-center justify-center py-2 px-3 rounded-xl text-xs font-semibold text-white bg-[#29251f] hover:bg-[#7a5235] transition duration-150 active:scale-98 shadow-2xs cursor-pointer"
        >
          Buy Now
        </button>
      </div>
    </article>
  );
}
