"use client";

import Link from "next/link";
import { useState } from "react";

interface SiteHeaderProps {
  activePage?: "home" | "furniture" | "custom" | "about" | "contact";
  userId?: string | null;
  isAdmin?: boolean;
  onSignOut?: () => void;
  businessName?: string;
}

export default function SiteHeader({
  activePage = "home",
  userId,
  isAdmin = false,
  onSignOut,
  businessName = "Gavika Furnitech",
}: SiteHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinkClass = (isActive: boolean) =>
    isActive
      ? "relative text-[#7a5235] font-semibold py-1 after:content-[''] after:absolute after:left-0 after:right-0 after:-bottom-0.5 after:h-[1.5px] after:rounded-full after:bg-[#8b5e3c]"
      : "text-[#3d352c] hover:text-[#8b5e3c] transition py-1";

  return (
    <>
      {/* Editorial Top Announcement Ribbon */}
      <div className="bg-[#1e1914] text-[#e7dccd] text-[10px] sm:text-[11px] tracking-[0.14em] uppercase py-2.5 px-4 border-b border-white/10">
        <div className="mx-auto max-w-7xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 sm:gap-5 overflow-x-auto no-scrollbar whitespace-nowrap">
            <span className="inline-flex items-center gap-2 text-[#d8bd91] font-semibold">
              <span className="h-1.5 w-1.5 rounded-full bg-[#d8bd91]" />
              <span>Handcrafted in Udaipur</span>
            </span>
            <span className="opacity-25 hidden sm:inline">•</span>
            <span className="hidden sm:inline text-white/75">
              Bespoke Sizing &amp; Finishes
            </span>
            <span className="opacity-25 hidden md:inline">•</span>
            <span className="hidden md:inline text-white/75">
              5-Stage Quality Check Before Dispatch
            </span>
          </div>

          <Link
            href="/custom-furniture"
            className="shrink-0 font-semibold text-[#d8bd91] hover:text-white transition inline-flex items-center gap-1.5"
          >
            <span>Book Design Consultation</span>
            <span>→</span>
          </Link>
        </div>
      </div>

      {/* Main Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-[#ded5c8]/75 bg-[#f8f5ef]/92 backdrop-blur-md shadow-[0_2px_16px_-6px_rgba(41,37,31,0.06)]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 sm:px-6 py-3.5 sm:py-4">
          <Link href="/" className="flex items-center gap-3 group">
            <img
              src="/Gavika-new-logo.png"
              alt={businessName}
              className="h-12 sm:h-14 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
            />
            <div>
              <p className="text-lg sm:text-xl font-serif font-bold tracking-wide text-[#29251f] leading-tight">
                {businessName}
              </p>
              <p className="text-[10px] font-semibold tracking-[0.24em] text-[#8b6f47] uppercase mt-0.5">
                Atelier &amp; Fine Furniture
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 lg:gap-8 text-sm font-medium md:flex">
            <Link href="/" className={navLinkClass(activePage === "home")}>
              Home
            </Link>
            <Link
              href="/furniture"
              className={navLinkClass(activePage === "furniture")}
            >
              Collection
            </Link>
            <Link
              href="/custom-furniture"
              className={navLinkClass(activePage === "custom")}
            >
              Custom Studio
            </Link>
            <Link href="/about" className={navLinkClass(activePage === "about")}>
              About
            </Link>
            <Link
              href="/#contact"
              className={navLinkClass(activePage === "contact")}
            >
              Contact
            </Link>

            {userId ? (
              <div className="flex items-center gap-3 pl-3 border-l border-[#ded5c8]">
                <Link
                  href={isAdmin ? "/admin/dashboard" : "/account"}
                  className="inline-flex items-center gap-2 rounded-full bg-[#efe7da] hover:bg-[#e5d8c5] border border-[#d9c8b1] px-4 py-2 text-xs font-semibold text-[#5a3927] transition"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  <span>{isAdmin ? "Admin Studio" : "My Account"}</span>
                </Link>
                {onSignOut && (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="text-xs text-stone-400 hover:text-red-600 transition cursor-pointer"
                  >
                    Logout
                  </button>
                )}
              </div>
            ) : (
              <Link
                href="/login"
                className="rounded-full bg-[#29251f] px-5 py-2.5 text-xs font-semibold tracking-wide text-white hover:bg-[#7a5235] transition shadow-xs"
              >
                Sign In
              </Link>
            )}
          </nav>

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden rounded-xl border border-[#ded5c8] bg-white/80 p-2 text-lg text-[#29251f] hover:bg-white transition cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? "✕" : "☰"}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#ded5c8] bg-[#f8f5ef] px-6 py-5 shadow-lg">
            <nav className="flex flex-col gap-3.5 text-sm font-medium">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className={
                  activePage === "home"
                    ? "text-[#7a5235] font-semibold"
                    : "text-[#29251f]"
                }
              >
                Home
              </Link>
              <Link
                href="/furniture"
                onClick={() => setMobileMenuOpen(false)}
                className={
                  activePage === "furniture"
                    ? "text-[#7a5235] font-semibold"
                    : "text-[#29251f]"
                }
              >
                Furniture Collection
              </Link>
              <Link
                href="/custom-furniture"
                onClick={() => setMobileMenuOpen(false)}
                className={
                  activePage === "custom"
                    ? "text-[#7a5235] font-semibold"
                    : "text-[#29251f]"
                }
              >
                Custom Studio
              </Link>
              <Link
                href="/about"
                onClick={() => setMobileMenuOpen(false)}
                className={
                  activePage === "about"
                    ? "text-[#7a5235] font-semibold"
                    : "text-[#29251f]"
                }
              >
                About Our Studio
              </Link>
              <Link
                href="/#contact"
                onClick={() => setMobileMenuOpen(false)}
                className="text-[#29251f]"
              >
                Contact
              </Link>

              <div className="pt-3 mt-1 border-t border-[#ded5c8] flex items-center justify-between">
                {userId ? (
                  <>
                    <Link
                      href={isAdmin ? "/admin/dashboard" : "/account"}
                      onClick={() => setMobileMenuOpen(false)}
                      className="inline-flex items-center gap-2 font-semibold text-[#7a5235]"
                    >
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                      <span>{isAdmin ? "Admin Dashboard" : "My Account"}</span>
                    </Link>
                    {onSignOut && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onSignOut();
                        }}
                        className="text-xs font-medium text-red-600 cursor-pointer"
                      >
                        Logout
                      </button>
                    )}
                  </>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full text-center rounded-full bg-[#29251f] px-5 py-2.5 text-xs font-semibold text-white"
                  >
                    Sign In / Register
                  </Link>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>
    </>
  );
}
