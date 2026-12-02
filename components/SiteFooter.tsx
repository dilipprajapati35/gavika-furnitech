"use client";

import { DEFAULT_ABOUT_DETAILS } from "@/data/about-data";
import Link from "next/link";

interface SiteFooterProps {
  businessName?: string;
  helpline?: string;
  email?: string;
  address?: string;
  whatsapp?: string;
  instagram?: string;
  hideFloatingWhatsapp?: boolean;
}

export default function SiteFooter({
  businessName = DEFAULT_ABOUT_DETAILS.businessName,
  helpline = DEFAULT_ABOUT_DETAILS.helpline,
  email = DEFAULT_ABOUT_DETAILS.email,
  address = DEFAULT_ABOUT_DETAILS.address,
  whatsapp = DEFAULT_ABOUT_DETAILS.whatsapp,
  instagram = DEFAULT_ABOUT_DETAILS.instagram,
  hideFloatingWhatsapp = false,
}: SiteFooterProps) {
  const waDigits = (whatsapp || "6378575020").replace(/\D/g, "");
  const waHref = `https://wa.me/${waDigits.length === 10 ? `91${waDigits}` : waDigits}?text=${encodeURIComponent(
    "Hello Gavika Furnitech! I'd like to discuss furniture designs."
  )}`;
  const instaHandle = (instagram || "gavikafurnitech")
    .replace(/^@/, "")
    .replace(/\/$/, "");
  const instaUrl = instaHandle.startsWith("http")
    ? instaHandle
    : `https://www.instagram.com/${instaHandle}/`;

  return (
    <>
      <footer className="border-t border-[#3c342b] bg-[#1a1612] text-[#d8d0c5]">
        <div className="mx-auto max-w-7xl px-6 py-16 lg:px-8">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {/* Brand Column */}
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <img
                  src="/Gavika-new-logo.png"
                  alt={businessName}
                  className="h-14 w-auto rounded-lg object-contain bg-white/95 p-1"
                />
                <div>
                  <p className="font-serif text-lg font-bold text-white">
                    {businessName}
                  </p>
                  <p className="text-[10px] tracking-[0.22em] text-[#d8bd91] uppercase">
                    Atelier &amp; Studio
                  </p>
                </div>
              </div>
              <p className="text-xs sm:text-sm leading-6 text-[#b5aba0]">
                Handcrafted solid-wood furniture &amp; bespoke room pieces built in Rajasthan, quality checked before dispatch across India.
              </p>
              <a
                href={instaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 px-3.5 py-1.5 text-xs font-medium text-[#d8bd91] transition"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
                <span>@{instaHandle}</span>
              </a>
            </div>

            {/* Explore Links */}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#d8bd91] mb-4">
                Explore Studio
              </p>
              <ul className="space-y-2.5 text-sm text-[#c7beb3]">
                <li>
                  <Link href="/" className="hover:text-white transition">
                    Home Showcase
                  </Link>
                </li>
                <li>
                  <Link href="/furniture" className="hover:text-white transition">
                    Furniture Collection
                  </Link>
                </li>
                <li>
                  <Link
                    href="/custom-furniture"
                    className="hover:text-white transition"
                  >
                    Custom Furniture Studio
                  </Link>
                </li>
                <li>
                  <Link href="/about" className="hover:text-white transition">
                    Heritage &amp; Quality Process
                  </Link>
                </li>
                <li>
                  <Link href="/account" className="hover:text-white transition">
                    Order Tracking
                  </Link>
                </li>
              </ul>
            </div>

            {/* Collections */}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#d8bd91] mb-4">
                Shop by Space
              </p>
              <ul className="space-y-2.5 text-sm text-[#c7beb3]">
                <li>
                  <Link
                    href="/furniture?category=Bed"
                    className="hover:text-white transition"
                  >
                    Heirloom Beds &amp; Frames
                  </Link>
                </li>
                <li>
                  <Link
                    href="/furniture?category=Sofa"
                    className="hover:text-white transition"
                  >
                    Living Room Sofas
                  </Link>
                </li>
                <li>
                  <Link
                    href="/furniture?category=Dining%20Table"
                    className="hover:text-white transition"
                  >
                    Dining Tables &amp; Sets
                  </Link>
                </li>
                <li>
                  <Link
                    href="/furniture?category=Wardrobe"
                    className="hover:text-white transition"
                  >
                    Wardrobes &amp; Storage
                  </Link>
                </li>
                <li>
                  <Link
                    href="/furniture?category=Office"
                    className="hover:text-white transition"
                  >
                    Study &amp; Office Desks
                  </Link>
                </li>
              </ul>
            </div>

            {/* Direct Contact */}
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#d8bd91] mb-4">
                Studio Concierge
              </p>
              {helpline && (
                <a
                  href={`tel:${helpline.replace(/[^\d+]/g, "")}`}
                  className="flex items-center gap-2.5 text-sm text-[#c7beb3] hover:text-white transition"
                >
                  <svg className="w-4 h-4 text-[#d8bd91] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                  <span>{helpline}</span>
                </a>
              )}
              {email && (
                <a
                  href={`mailto:${email}`}
                  className="flex items-center gap-2.5 text-sm text-[#c7beb3] hover:text-white transition truncate"
                >
                  <svg className="w-4 h-4 text-[#d8bd91] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                    <polyline points="22,6 12,13 2,6" />
                  </svg>
                  <span className="truncate">{email}</span>
                </a>
              )}
              {address && (
                <p className="flex items-start gap-2.5 text-xs text-[#9c9185] leading-relaxed">
                  <svg className="w-4 h-4 text-[#d8bd91] shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  <span>{address}</span>
                </p>
              )}

              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-[#d8bd91] hover:text-[#1a1612] border border-white/15 px-4 py-2.5 text-xs font-semibold text-[#d8bd91] transition"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                </svg>
                <span>WhatsApp Consultation ↗</span>
              </a>
            </div>
          </div>

          <div className="mt-12 border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/45">
            <p>© 2026 {businessName}. Handcrafted in Udaipur, India.</p>
            <p>100% Seasoned Solid Wood • 5-Year Joinery Guarantee</p>
          </div>
        </div>
      </footer>

      {/* Subtle Floating WhatsApp Design Concierge */}
      {!hideFloatingWhatsapp && (
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp for furniture design assistance"
          className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2.5 rounded-full bg-[#221d17] hover:bg-[#7a5235] text-[#f8f5ef] px-4 py-3 text-xs sm:text-sm font-semibold shadow-2xl transition-all duration-200 hover:-translate-y-0.5 border border-[#d8bd91]/40"
        >
          <span className="h-2.5 w-2.5 rounded-full bg-[#25D366] animate-pulse" />
          <svg className="w-4 h-4 text-[#d8bd91]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          </svg>
          <span className="hidden sm:inline">Speak with a Designer</span>
        </a>
      )}
    </>
  );
}
