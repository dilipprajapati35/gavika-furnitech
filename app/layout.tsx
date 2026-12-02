import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  title: "Gavika Furnitech | Bespoke & Luxury Solid Wood Furniture",
  description:
    "Handcrafted solid wood furniture and custom interior pieces crafted in Udaipur, Rajasthan. Quality checked and delivered across India.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className="h-full antialiased"
      suppressHydrationWarning
    >
      <body
        className="min-h-full flex flex-col bg-[#f8f5ef] text-[#29251f] font-sans selection:bg-[#8b5e3c] selection:text-white"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
