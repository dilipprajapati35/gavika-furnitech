"use client";

import HeroShowcaseCarousel from "@/components/HeroShowcaseCarousel";
import MaterialsAtelierSection from "@/components/MaterialsAtelierSection";
import ProductCarousel from "@/components/ProductCarousel";
import ProductShareModal, { ShareableProduct } from "@/components/ProductShareModal";
import RoomCategoryCarousel from "@/components/RoomCategoryCarousel";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import TestimonialsCarousel from "@/components/TestimonialsCarousel";
import {
  AboutDetails,
  DEFAULT_ABOUT_DETAILS,
  normalizeAboutDetails,
} from "@/data/about-data";
import { locationData } from "@/data/locations";
import { interleaveProductsByCategory } from "@/utils/categories";
import {
  calculateDiscount,
  extractProductImages,
  formatPrice,
} from "@/utils/product-images";
import { supabase } from "@/utils/supabase/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

type DbProduct = {
  id: string;
  name: string;
  category: string;
  description: string | null;
  price: string;
  mrp?: string | null;
  image_url: string;
  image: string;
  images?: string[];
};

export default function Home() {
  const router = useRouter();
  const [sessionUser, setSessionUser] = useState<any>(null);
  const [userId, setUserId] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [featuredProducts, setFeaturedProducts] = useState<DbProduct[]>([]);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [aboutDetails, setAboutDetails] = useState<AboutDetails>(DEFAULT_ABOUT_DETAILS);
  const [productsLoading, setProductsLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<"home" | "about" | "contact">("home");

  // Multi-image active index for each product card
  const [cardActiveIndices, setCardActiveIndices] = useState<Record<string, number>>({});
  const touchCardStartRef = useRef<{ id: string; x: number; y: number } | null>(null);
  const touchModalStartRef = useRef<{ x: number; y: number } | null>(null);

  // Gallery Modal & Share State
  const [galleryProduct, setGalleryProduct] = useState<{
    product: DbProduct;
    activeIndex: number;
  } | null>(null);
  const [shareProduct, setShareProduct] = useState<ShareableProduct | null>(null);

  const openProductGallery = useCallback((product: DbProduct, activeIndex: number = 0) => {
    setGalleryProduct({ product, activeIndex });
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("product", product.id);
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  const closeProductGallery = useCallback(() => {
    setGalleryProduct(null);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("product");
      url.searchParams.delete("view");
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  // Razorpay Checkout State
  const [checkoutProduct, setCheckoutProduct] = useState<DbProduct | null>(null);
  const [checkoutCustomer, setCheckoutCustomer] = useState({
    name: "",
    email: "",
    mobile: "",
    country: "India",
    state: "",
    city: "",
    customCity: "",
    address: "",
    pincode: "",
  });

  const checkoutCountries = Object.keys(locationData);
  const checkoutAvailableStates =
    checkoutCustomer.country && locationData[checkoutCustomer.country]
      ? Object.keys(locationData[checkoutCustomer.country])
      : [];
  const checkoutAvailableCities =
    checkoutCustomer.country &&
      checkoutCustomer.state &&
      locationData[checkoutCustomer.country]?.[checkoutCustomer.state]
      ? locationData[checkoutCustomer.country][checkoutCustomer.state]
      : [];

  const [checkoutErrors, setCheckoutErrors] = useState<Record<string, string>>({});
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [paymentSuccess, setPaymentSuccess] = useState<{
    orderNumber: string;
    paymentId: string;
    productName: string;
    amount: number;
  } | null>(null);

  async function handleBuyNow(product: DbProduct) {
    const cleanNum = product.price.replace(/[^\d.]/g, "");
    if (!cleanNum || isNaN(Number(cleanNum)) || Number(cleanNum) <= 0) {
      alert(
        `"${product.name}" pricing is upon custom quotation. Please click "Custom" to submit your specifications.`
      );
      return;
    }

    // Require user login before purchasing
    let currentUser = sessionUser;
    if (!currentUser) {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.user) {
        currentUser = session.user;
        setSessionUser(session.user);
        setUserId(session.user.id);
      }
    }

    if (!currentUser) {
      const returnUrl = `/?buy=${encodeURIComponent(product.id)}`;
      router.push(
        `/login?redirect=${encodeURIComponent(returnUrl)}&reason=buy&productName=${encodeURIComponent(product.name)}`
      );
      return;
    }

    setCheckoutProduct(product);
    setCheckoutError("");
    setCheckoutErrors({});

    setCheckoutCustomer((prev) => ({
      name:
        (currentUser?.user_metadata as any)?.full_name ||
        prev.name ||
        "",
      email: currentUser?.email || prev.email || "",
      mobile:
        (currentUser?.user_metadata as any)?.mobile ||
        currentUser?.phone ||
        prev.mobile ||
        "",
      country: prev.country || "India",
      state: prev.state || "",
      city: prev.city || "",
      customCity: prev.customCity || "",
      address: prev.address || "",
      pincode: prev.pincode || "",
    }));
  }

  const loadRazorpayScript = () => {
    return new Promise<boolean>((resolve) => {
      if (typeof window !== "undefined" && (window as any).Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  async function handleProceedToPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!checkoutProduct) return;

    const errors: Record<string, string> = {};
    if (!checkoutCustomer.name.trim()) errors.name = "Full Name is required.";
    let cleanPhone = checkoutCustomer.mobile.replace(/\D/g, "");
    if (cleanPhone.startsWith("91") && cleanPhone.length > 10) {
      cleanPhone = cleanPhone.slice(2);
    } else if (cleanPhone.startsWith("0") && cleanPhone.length > 10) {
      cleanPhone = cleanPhone.slice(1);
    }
    if (!cleanPhone || cleanPhone.length !== 10) {
      errors.mobile = "Please enter a valid 10-digit mobile number.";
    }
    if (
      !checkoutCustomer.email.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(checkoutCustomer.email.trim())
    ) {
      errors.email = "Please enter a valid email address.";
    }
    if (!checkoutCustomer.country) {
      errors.country = "Please select Country.";
    }
    if (!checkoutCustomer.state) {
      errors.state = "Please select State.";
    }
    const effectiveCity =
      checkoutCustomer.city === "Other"
        ? checkoutCustomer.customCity.trim()
        : checkoutCustomer.city.trim();
    if (!effectiveCity) {
      errors.city = "Please select or enter City.";
    }
    if (!checkoutCustomer.address.trim()) {
      errors.address = "Flat / House No. & Street address is required.";
    }
    if (!/^\d{6}$/.test(checkoutCustomer.pincode.trim())) {
      errors.pincode = "Enter a valid 6-digit PIN code.";
    }

    if (Object.keys(errors).length > 0) {
      setCheckoutErrors(errors);
      return;
    }

    setCheckoutLoading(true);
    setCheckoutError("");

    try {
      const cleanNum = checkoutProduct.price.replace(/[^\d.]/g, "");
      const amount = Number(cleanNum);
      const amountInPaise = Math.round(amount * 100);

      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        setCheckoutError("Failed to load Razorpay payment SDK. Please check your internet connection.");
        setCheckoutLoading(false);
        return;
      }

      const fullDeliveryAddress = [
        checkoutCustomer.address.trim(),
        effectiveCity,
        checkoutCustomer.state.trim(),
        checkoutCustomer.pincode.trim() ? `PIN: ${checkoutCustomer.pincode.trim()}` : "",
        checkoutCustomer.country.trim(),
      ]
        .filter(Boolean)
        .join(", ");

      const res = await fetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amountInPaise,
          currency: "INR",
          receipt: `rcpt_${checkoutProduct.id.slice(0, 8)}_${Date.now()}`,
          notes: {
            productId: checkoutProduct.id,
            productName: checkoutProduct.name,
            customerName: checkoutCustomer.name,
            customerPhone: cleanPhone,
            customerEmail: checkoutCustomer.email,
            deliveryAddress: fullDeliveryAddress,
            userId: userId || sessionUser?.id || "",
          },
        }),
      });

      const orderData = await res.json();

      if (!res.ok || !orderData.success) {
        setCheckoutError(orderData.error || "Failed to create payment order with Razorpay.");
        setCheckoutLoading(false);
        return;
      }

      const options = {
        key: orderData.key_id || orderData.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        name: "Gavika Furnitech",
        description: `Order: ${checkoutProduct.name}`,
        image: "/Gavika-new-logo.png",
        order_id: orderData.order_id || orderData.orderId,
        prefill: {
          name: checkoutCustomer.name,
          email: checkoutCustomer.email,
          contact: cleanPhone,
        },
        theme: {
          color: "#3d281c",
        },
        handler: async function (response: any) {
          try {
            const {
              data: { session },
            } = await supabase.auth.getSession();
            const currentUserId = session?.user?.id || userId || sessionUser?.id || null;
            const userAccessToken = session?.access_token || null;

            const verifyRes = await fetch("/api/verify-payment", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                order_id: response.razorpay_order_id,
                payment_id: response.razorpay_payment_id,
                signature: response.razorpay_signature,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                access_token: userAccessToken,
                orderDetails: {
                  product_id: checkoutProduct.id,
                  product_name: checkoutProduct.name,
                  product_image:
                    checkoutProduct.images?.[0] ||
                    checkoutProduct.image_url ||
                    checkoutProduct.image ||
                    null,
                  amount,
                  user_id: currentUserId,
                  delivery_address: fullDeliveryAddress,
                  customer_name: checkoutCustomer.name,
                  customer_mobile: cleanPhone,
                  customer_email: checkoutCustomer.email,
                },
              }),
            });

            const verifyData = await verifyRes.json();

            if (verifyRes.ok && verifyData.success) {
              const finalOrderNumber = verifyData.orderNumber;

              // Client-side confirmation: make sure order and custom_requests exist under this user's account
              if (currentUserId) {
                try {
                  const { data: existingOrd } = await supabase
                    .from("orders")
                    .select("id")
                    .eq("order_number", finalOrderNumber)
                    .maybeSingle();

                  if (!existingOrd) {
                    const reqNumber = `REQ-${Date.now().toString().slice(-6)}`;
                    const { data: clientReq } = await supabase
                      .from("custom_requests")
                      .insert({
                        request_id: reqNumber,
                        user_id: currentUserId,
                        full_name: checkoutCustomer.name,
                        mobile: cleanPhone,
                        email: checkoutCustomer.email,
                        furniture_type: checkoutProduct.name,
                        catalogue_design_name: checkoutProduct.name,
                        catalogue_design_id: checkoutProduct.id,
                        catalogue_design_image_url:
                          checkoutProduct.images?.[0] || checkoutProduct.image_url || checkoutProduct.image || null,
                        delivery_location: fullDeliveryAddress,
                        requirement: `Direct online purchase via Razorpay (Payment: ${response.razorpay_payment_id})`,
                        status: "Order Confirmed",
                      })
                      .select("id")
                      .maybeSingle();

                    await supabase.from("orders").insert({
                      order_number: finalOrderNumber,
                      user_id: currentUserId,
                      request_id: clientReq?.id || null,
                      amount,
                      status: "Confirmed",
                      payment_status: "paid",
                      razorpay_order_id: response.razorpay_order_id || null,
                      razorpay_payment_id: response.razorpay_payment_id || null,
                      delivery_address: fullDeliveryAddress,
                    });
                  }
                } catch (clientSyncErr) {
                  console.warn("Client-side order sync note:", clientSyncErr);
                }
              }

              setCheckoutProduct(null);
              setPaymentSuccess({
                orderNumber: finalOrderNumber,
                paymentId: response.razorpay_payment_id,
                productName: checkoutProduct.name,
                amount,
              });
            } else {
              setCheckoutError(verifyData.error || "Payment verification failed.");
            }
          } catch (err: any) {
            setCheckoutError("Error verifying payment: " + err.message);
          } finally {
            setCheckoutLoading(false);
          }
        },
        modal: {
          ondismiss: function () {
            setCheckoutLoading(false);
          },
        },
      };

      const razorpayInstance = new (window as any).Razorpay(options);
      razorpayInstance.on("payment.failed", function (response: any) {
        setCheckoutError(`Payment failed: ${response.error?.description || "Transaction declined"}`);
        setCheckoutLoading(false);
      });
      razorpayInstance.open();
    } catch (err: any) {
      console.error("Razorpay exception:", err);
      setCheckoutError(err.message || "An unexpected error occurred.");
      setCheckoutLoading(false);
    }
  }

  const nextGalleryImage = useCallback(() => {
    setGalleryProduct((prev) => {
      if (!prev) return null;
      const total = prev.product.images?.length || 1;
      return {
        ...prev,
        activeIndex: (prev.activeIndex + 1) % total,
      };
    });
  }, []);

  const prevGalleryImage = useCallback(() => {
    setGalleryProduct((prev) => {
      if (!prev) return null;
      const total = prev.product.images?.length || 1;
      return {
        ...prev,
        activeIndex: (prev.activeIndex - 1 + total) % total,
      };
    });
  }, []);

  // Keyboard navigation for image gallery modal
  useEffect(() => {
    if (!galleryProduct) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setGalleryProduct(null);
      } else if (e.key === "ArrowLeft") {
        prevGalleryImage();
      } else if (e.key === "ArrowRight") {
        nextGalleryImage();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [galleryProduct, nextGalleryImage, prevGalleryImage]);

  useEffect(() => {
    const handleScrollOrHash = () => {
      if (
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 100
      ) {
        setActiveSection("contact");
        return;
      }

      const contactSection = document.getElementById("contact");
      const processSection = document.getElementById("process");
      const scrollPosition = window.scrollY + 250;

      if (contactSection && scrollPosition >= contactSection.offsetTop) {
        setActiveSection("contact");
      } else if (processSection && scrollPosition >= processSection.offsetTop) {
        setActiveSection("about");
      } else {
        setActiveSection("home");
      }
    };

    if (window.location.hash === "#contact") {
      setActiveSection("contact");
    } else if (window.location.hash === "#process") {
      setActiveSection("about");
    } else {
      handleScrollOrHash();
    }

    window.addEventListener("scroll", handleScrollOrHash, { passive: true });
    window.addEventListener("hashchange", handleScrollOrHash);

    return () => {
      window.removeEventListener("scroll", handleScrollOrHash);
      window.removeEventListener("hashchange", handleScrollOrHash);
    };
  }, []);

  useEffect(() => {
    // Load real products from database for Featured Designs (diverse cross-category showcase)
    supabase
      .from("products")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (!error && data && data.length > 0) {
          const mapped = data.map((p: any) => {
            const imgs = extractProductImages(p);
            const rawPrice = p.price || "Custom Quote";
            const priceParts = rawPrice.split("|||");
            const cleanPrice = priceParts[0].trim();
            const embeddedMrp = priceParts[1]?.trim() || null;
            return {
              id: p.id,
              name: p.name,
              category: p.category,
              description: p.description,
              price: cleanPrice,
              mrp: p.mrp || embeddedMrp || null,
              image_url: imgs[0] || p.image_url || "",
              image: imgs[0] || p.image_url || "",
              images: imgs,
            };
          });
          // Interleave across categories so each featured card shows a different type of furniture
          const counts: Record<string, number> = {};
          for (const item of mapped) {
            const cat = item.category?.trim() || "Other";
            counts[cat] = (counts[cat] || 0) + 1;
          }
          setCategoryCounts(counts);

          const diverseFeatured = interleaveProductsByCategory(mapped);
          setFeaturedProducts(diverseFeatured.slice(0, 12));
        }
        setProductsLoading(false);
      });

    // Fetch editable studio contact & brand details
    fetch("/api/about", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((resData) => {
        if (resData?.details) {
          setAboutDetails(normalizeAboutDetails(resData.details));
        }
      })
      .catch(() => {});

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user && session?.access_token) {
        setSessionUser(session.user);
        setUserId(session.user.id);
        supabase
          .from("admin_users")
          .select("user_id")
          .eq("user_id", session.user.id)
          .maybeSingle()
          .then(({ data }) => {
            if (data) setIsAdmin(true);
          });
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessionUser(session?.user || null);
      setUserId(session?.user?.id || "");
      if (!session?.user) {
        setIsAdmin(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Auto-open checkout modal if returning from login with ?buy=<productId>
  useEffect(() => {
    if (typeof window === "undefined" || !featuredProducts.length || !sessionUser) return;
    const params = new URLSearchParams(window.location.search);
    const buyProductId = params.get("buy");
    if (!buyProductId) return;

    const targetProduct = featuredProducts.find((p) => p.id === buyProductId);
    if (targetProduct) {
      handleBuyNow(targetProduct);
      window.history.replaceState({}, "", window.location.pathname);
    } else {
      router.push(`/furniture?buy=${encodeURIComponent(buyProductId)}`);
    }
  }, [featuredProducts, sessionUser]);

  // Deep-linking: auto-open product modal when URL has ?product=<id> or ?view=<id>
  useEffect(() => {
    if (typeof window === "undefined" || !featuredProducts.length) return;
    const params = new URLSearchParams(window.location.search);
    const targetId = params.get("product") || params.get("view");
    if (!targetId) return;

    const targetProduct = featuredProducts.find(
      (p) => p.id === targetId || p.id.toLowerCase().startsWith(targetId.toLowerCase())
    );
    if (targetProduct) {
      openProductGallery(targetProduct, 0);
      setTimeout(() => {
        const el = document.getElementById(`product-${targetProduct.id}`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 350);
    } else {
      router.push(`/furniture?product=${encodeURIComponent(targetId)}`);
    }
  }, [featuredProducts, openProductGallery, router]);

  const waDigits = (aboutDetails.whatsapp || "6378575020").replace(/\D/g, "");
  const waHref = `https://wa.me/${waDigits.length === 10 ? `91${waDigits}` : waDigits}?text=${encodeURIComponent(
    "Hello Gavika Furnitech! I'd like to discuss custom furniture."
  )}`;

  return (
    <main className="min-h-screen bg-[#f8f5ef] text-[#29251f]">
      {/* SHARED ANNOUNCEMENT BAR & NAVBAR */}
      <SiteHeader
        activePage={activeSection === "contact" ? "contact" : "home"}
        userId={userId}
        isAdmin={isAdmin}
        businessName={aboutDetails.businessName}
        onSignOut={async () => {
          await supabase.auth.signOut();
          setSessionUser(null);
          setUserId("");
          setIsAdmin(false);
        }}
      />

      {/* EDITORIAL HERO + SHOWCASE CAROUSEL */}
      <section id="home" className="relative overflow-hidden border-b border-[#e7dccd]/70">
        <div className="mx-auto grid max-w-7xl items-center gap-10 lg:gap-14 px-6 pt-8 pb-16 sm:pt-12 sm:pb-20 lg:grid-cols-12 lg:px-8 lg:pt-14 lg:pb-24">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#efe7da] border border-[#ded5c8] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#7a5235] mb-5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#8b5e3c]" />
              <span>Udaipur Craft Studio • Pan-India Delivery</span>
            </div>

            <h1 className="max-w-2xl font-serif text-4xl sm:text-5xl lg:text-[3.85rem] font-semibold leading-[1.08] tracking-tight text-[#29251f]">
              Furniture Made{" "}
              <span className="italic font-medium text-[#8b5e3c] block sm:inline">
                For Your Space.
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-base sm:text-lg leading-relaxed text-[#625b52]">
              Handcrafted solid-wood designs and bespoke custom furniture built around your exact floorplan, finish preferences, and daily comfort.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/furniture"
                className="inline-flex items-center gap-2 rounded-full bg-[#29251f] px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-[#7a5235] shadow-md hover:shadow-lg"
              >
                <span>Explore Collection</span>
                <span>→</span>
              </Link>

              <Link
                href="/custom-furniture"
                className="inline-flex items-center gap-2 rounded-full border border-[#c8b8a3] bg-white px-7 py-3.5 text-sm font-semibold text-[#29251f] transition hover:bg-[#29251f] hover:text-white shadow-2xs"
              >
                <span>Design Custom Piece</span>
              </Link>
            </div>

            {/* Trust Stats Row */}
            <div className="mt-10 grid grid-cols-3 gap-4 sm:gap-8 border-t border-[#ded5c8] pt-7">
              <div>
                <p className="font-serif text-xl sm:text-2xl font-bold text-[#29251f]">
                  Custom
                </p>
                <p className="mt-0.5 text-xs sm:text-sm text-[#746c62]">
                  Tailored to your dimensions
                </p>
              </div>

              <div>
                <p className="font-serif text-xl sm:text-2xl font-bold text-[#29251f]">
                  5-Stage QC
                </p>
                <p className="mt-0.5 text-xs sm:text-sm text-[#746c62]">
                  Video check before dispatch
                </p>
              </div>

              <div>
                <p className="font-serif text-xl sm:text-2xl font-bold text-[#29251f]">
                  Udaipur
                </p>
                <p className="mt-0.5 text-xs sm:text-sm text-[#746c62]">
                  Master woodcraft studio
                </p>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: AUTO-PLAYING INTERIOR & CRAFT CAROUSEL */}
          <div className="lg:col-span-6">
            <HeroShowcaseCarousel />
          </div>
        </div>
      </section>

      {/* TRUST & QUALITY GUARANTEES STRIP */}
      <section className="border-b border-[#ded5c8] bg-white/80">
        <div className="mx-auto max-w-7xl px-6 py-7 lg:px-8 grid grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              title: "Seasoned Solid Wood",
              sub: "Kiln-dried Teak & Sheesham frames",
              icon: (
                <svg className="w-5 h-5 text-[#7a5235]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2L2 7l10 5 10-5-10-5z" />
                  <path d="M2 17l10 5 10-5" />
                  <path d="M2 12l10 5 10-5" />
                </svg>
              ),
            },
            {
              title: "Exact Space Fit",
              sub: "Customize size, fabric & wood polish",
              icon: (
                <svg className="w-5 h-5 text-[#7a5235]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                </svg>
              ),
            },
            {
              title: "Pre-Dispatch Video",
              sub: "Inspect your finished piece live",
              icon: (
                <svg className="w-5 h-5 text-[#7a5235]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="23 7 16 12 23 17 23 7" />
                  <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                </svg>
              ),
            },
            {
              title: "5-Year Warranty",
              sub: "Protected structural joinery coverage",
              icon: (
                <svg className="w-5 h-5 text-[#7a5235]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              ),
            },
          ].map((item) => (
            <div key={item.title} className="flex items-start gap-3.5">
              <div className="h-10 w-10 rounded-xl bg-[#faf7f2] border border-[#e7dccd] flex items-center justify-center shrink-0 shadow-2xs">
                {item.icon}
              </div>
              <div>
                <p className="text-xs sm:text-sm font-bold text-[#29251f]">
                  {item.title}
                </p>
                <p className="text-[11px] sm:text-xs text-[#746c62] mt-0.5">
                  {item.sub}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SHOP BY SPACE / ROOM CATEGORY CAROUSEL */}
      <RoomCategoryCarousel categoryCounts={categoryCounts} />

      {/* FEATURED DESIGNS INTERACTIVE CAROUSEL */}
      <section className="mx-auto max-w-7xl px-6 py-12 sm:py-16 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#8b5e3c]">
              Featured Collection
            </p>
            <h2 className="mt-1.5 text-3xl sm:text-4xl font-serif font-semibold tracking-tight text-[#29251f]">
              Made to Look Beautiful. Built to Last.
            </h2>
          </div>

          <Link
            href="/furniture"
            className="inline-flex items-center gap-2 self-start sm:self-auto rounded-full border border-[#cfc4b5] bg-white px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#29251f] transition hover:bg-[#29251f] hover:text-white shadow-2xs"
          >
            <span>View All Catalogue</span>
            <span>→</span>
          </Link>
        </div>

        <ProductCarousel
          products={featuredProducts}
          loading={productsLoading}
          onView={(product, activeIndex) =>
            openProductGallery(product as DbProduct, activeIndex)
          }
          onBuyNow={(product) => handleBuyNow(product as DbProduct)}
          onShare={(product) => setShareProduct(product as ShareableProduct)}
        />
      </section>

      {/* BESPOKE CUSTOM FURNITURE STUDIO */}
      <section id="custom" className="bg-[#221d17] text-white relative overflow-hidden">
        <div className="mx-auto max-w-7xl px-6 py-20 lg:py-24 lg:px-8 relative z-10">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#d5ad84]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#d5ad84]" />
                <span>Bespoke Custom Studio</span>
              </span>

              <h2 className="mt-5 font-serif text-4xl font-semibold tracking-tight sm:text-5xl leading-tight">
                Have an idea?{" "}
                <span className="block italic text-[#d5ad84]">
                  Let&apos;s build it around your room.
                </span>
              </h2>

              <p className="mt-6 max-w-xl text-base sm:text-lg leading-8 text-[#d2c9be]">
                Share your requirements, exact room dimensions, Pinterest inspiration, or hand sketches. Our craftsmen prepare your drawing, quotation, and tailored material samples.
              </p>

              <div className="mt-9 flex flex-wrap gap-3.5">
                <Link
                  href="/custom-furniture"
                  className="inline-flex items-center gap-2 rounded-full bg-[#d8bd91] px-7 py-3.5 text-sm font-bold text-[#221d17] transition hover:bg-white shadow-lg"
                >
                  <span>Submit Custom Request</span>
                  <span>→</span>
                </Link>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/5 hover:bg-white/15 px-6 py-3.5 text-sm font-semibold text-white transition"
                >
                  <svg className="w-4 h-4 text-[#d5ad84]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                  </svg>
                  <span>Share Sketch on WhatsApp</span>
                </a>
              </div>
            </div>

            <div className="rounded-[2rem] border border-white/15 bg-white/5 backdrop-blur-sm p-7 sm:p-9 shadow-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#d5ad84]">
                Your Custom Build Roadmap
              </p>

              <div className="mt-7 space-y-4">
                {[
                  ["01", "Tell us your requirement", "Dimensions, wood preference & reference photo"],
                  ["02", "Get quotation & 2D drawing", "Transparent breakdown reviewed with you"],
                  ["03", "Approve design & finish", "Confirm polish shade & fabric swatch"],
                  ["04", "Pay 30% booking advance", "Tracked transparently inside My Account"],
                  ["05", "Crafting & quality dispatch", "Video check before doorstep delivery"],
                ].map(([number, title, desc]) => (
                  <div
                    key={number}
                    className="flex items-start gap-4 border-b border-white/10 pb-4 last:border-b-0 last:pb-0"
                  >
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#d5ad84]/20 border border-[#d5ad84]/40 text-xs font-bold text-[#d5ad84]">
                      {number}
                    </span>
                    <div>
                      <p className="font-semibold text-sm sm:text-base text-white">
                        {title}
                      </p>
                      <p className="text-xs text-white/60 mt-0.5">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PROCESS TIMELINE */}
      <section id="process" className="bg-[#efe8dc] border-y border-[#ded5c8]">
        <div className="mx-auto max-w-7xl px-6 py-16 sm:py-20 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#8b5e3c]">
                Our Workshop Process
              </p>
              <h2 className="mt-2 text-3xl sm:text-4xl font-serif font-semibold text-[#29251f]">
                From Idea to Your Doorstep
              </h2>
            </div>

            <Link
              href="/about"
              className="inline-flex items-center gap-2 self-start md:self-auto text-xs sm:text-sm font-semibold text-[#7a5235] hover:text-[#29251f] transition underline underline-offset-4"
            >
              <span>See Workshop Stage Photos</span>
              <span>↗</span>
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-5">
            {[
              {
                title: "Requirement",
                desc: "Room sizing, wood choice & inspiration discussion",
              },
              {
                title: "Design & Drawing",
                desc: "Concept layout & exact structural measurements",
              },
              {
                title: "Manufacturing",
                desc: "Precision joinery, carving & hand-sanded polish",
              },
              {
                title: "Quality Check",
                desc: "Multi-stage workshop audit & video preview",
              },
              {
                title: "Safe Delivery",
                desc: "Multi-layer foam crating & home placement",
              },
            ].map((step, index) => (
              <div
                key={step.title}
                className="rounded-3xl bg-[#f8f5ef] border border-[#e0d4c3] p-6 shadow-2xs hover:shadow-md hover:-translate-y-1 transition-all duration-300"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#29251f] text-xs font-bold text-[#d8bd91]">
                  0{index + 1}
                </div>

                <h3 className="mt-4 font-serif text-lg font-semibold text-[#29251f]">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-xs text-[#6e6459] leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* INTERACTIVE MATERIALS & FINISHES ATELIER */}
      <MaterialsAtelierSection />

      {/* TESTIMONIALS CAROUSEL */}
      <TestimonialsCarousel />

      {/* CONTACT STUDIO */}
      <section id="contact" className="mx-auto max-w-7xl px-6 pb-20 pt-4 lg:px-8">
        <div className="rounded-[2rem] bg-gradient-to-br from-[#e2d0b9] to-[#d5bea0] p-7 sm:p-12 lg:p-14 border border-[#c9b090] shadow-md">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#6d472b]">
                Start Your Project
              </p>

              <h2 className="mt-3 font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#29251f]">
                Let&apos;s Create Furniture Made for You.
              </h2>

              <p className="mt-4 max-w-xl text-sm sm:text-base leading-7 text-[#4e4237]">
                Tell us what your space needs — our studio consultants will recommend wood species, finishes, sizing, and pricing right away.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/custom-furniture"
                  className="inline-flex items-center gap-2 rounded-full bg-[#29251f] px-6 py-3 text-xs sm:text-sm font-semibold text-white hover:bg-[#7a5235] transition shadow-sm"
                >
                  <span>Start Custom Request</span>
                  <span>→</span>
                </Link>
                <Link
                  href="/about"
                  className="inline-flex items-center gap-2 rounded-full bg-white/80 hover:bg-white px-6 py-3 text-xs sm:text-sm font-semibold text-[#29251f] border border-[#b99f80] transition"
                >
                  <span>About Our Studio</span>
                </Link>
              </div>
            </div>

            <div className="rounded-3xl bg-[#f8f5ef] p-7 border border-[#e7dccd] shadow-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#8b5e3c]">
                    Founders
                  </p>
                  <p className="mt-1 font-semibold text-[#29251f]">
                    {aboutDetails.ownerName || "Tejas Chouhan & Ankit Lohar"}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#8b5e3c]">
                    Studio Location
                  </p>
                  <p className="mt-1 font-semibold text-[#29251f]">
                    {aboutDetails.address || "Udaipur, Rajasthan"}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#8b5e3c]">
                    WhatsApp / Helpline
                  </p>
                  <a
                    href={`tel:${(aboutDetails.helpline || "6378575020").replace(/[^\d+]/g, "")}`}
                    className="mt-1 block font-semibold text-[#29251f] hover:text-[#8b5e3c]"
                  >
                    {aboutDetails.helpline || "6378575020"}
                  </a>
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#8b5e3c]">
                    Email
                  </p>
                  <a
                    href={`mailto:${aboutDetails.email || "gavikafurnitech@gmail.com"}`}
                    className="mt-1 block font-semibold text-[#29251f] hover:text-[#8b5e3c] truncate"
                  >
                    {aboutDetails.email || "gavikafurnitech@gmail.com"}
                  </a>
                </div>
              </div>

              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-7 flex items-center justify-center gap-2 w-full rounded-full bg-[#29251f] px-6 py-3.5 text-center text-sm font-semibold text-white transition hover:bg-[#7a5235] shadow-sm"
              >
                <svg className="w-4 h-4 text-[#d8bd91]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                </svg>
                <span>WhatsApp Our Design Team</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* SHARED LUXURY FOOTER & FLOATING WHATSAPP */}
      <SiteFooter
        businessName={aboutDetails.businessName}
        helpline={aboutDetails.helpline}
        email={aboutDetails.email}
        address={aboutDetails.address}
        whatsapp={aboutDetails.whatsapp}
        instagram={aboutDetails.instagram}
        hideFloatingWhatsapp={Boolean(galleryProduct || checkoutProduct || shareProduct)}
      />

      {/* Product Gallery Modal (High-Res Multi-Image Viewer, Full Uncropped Photo View) */}
      {galleryProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-md p-2 sm:p-4 md:p-6"
          onClick={closeProductGallery}
        >
          <div
            className="relative w-full max-w-5xl lg:max-w-6xl xl:max-w-7xl overflow-hidden rounded-2xl sm:rounded-3xl bg-[#1c1917] text-white shadow-2xl flex flex-col max-h-[96vh] sm:max-h-[95vh] border border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 sm:px-6 sm:py-3.5 bg-[#141210]">
              <div className="min-w-0 pr-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#8b6f47]/30 border border-[#8b6f47]/50 px-2.5 py-0.5 text-[10px] sm:text-xs font-medium text-[#d8bd91]">
                    {galleryProduct.product.category}
                  </span>
                  <span className="text-[11px] sm:text-xs text-white/50">
                    Photo {galleryProduct.activeIndex + 1} of{" "}
                    {galleryProduct.product.images?.length || 1}
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-semibold text-white mt-0.5 truncate">
                  {galleryProduct.product.name}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                {/* Share Button */}
                <button
                  type="button"
                  onClick={() => setShareProduct(galleryProduct.product as any)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/90 hover:text-white px-3 py-1 text-xs font-medium transition cursor-pointer"
                  title="Share this design"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="18" cy="5" r="3" />
                    <circle cx="6" cy="12" r="3" />
                    <circle cx="18" cy="19" r="3" />
                    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                  </svg>
                  <span>Share</span>
                </button>

                <a
                  href={
                    galleryProduct.product.images?.[galleryProduct.activeIndex] ||
                    galleryProduct.product.image ||
                    galleryProduct.product.image_url ||
                    "#"
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white px-3 py-1 text-xs font-medium transition"
                  title="Open original high-res photo in full size"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                  <span>Full Size ⤢</span>
                </a>

                <button
                  type="button"
                  onClick={closeProductGallery}
                  className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20 active:bg-white/30 hover:text-white transition"
                  aria-label="Close modal"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Main Image Showcase: 100% Full Uncropped Image */}
            <div
              onTouchStart={(e) => {
                touchModalStartRef.current = {
                  x: e.touches[0].clientX,
                  y: e.touches[0].clientY,
                };
              }}
              onTouchEnd={(e) => {
                if (!touchModalStartRef.current) return;
                const diffX = touchModalStartRef.current.x - e.changedTouches[0].clientX;
                const diffY = touchModalStartRef.current.y - e.changedTouches[0].clientY;
                if (Math.abs(diffX) > 35 && Math.abs(diffX) > Math.abs(diffY)) {
                  if (diffX > 0) {
                    nextGalleryImage();
                  } else {
                    prevGalleryImage();
                  }
                }
                touchModalStartRef.current = null;
              }}
              className="relative flex-1 flex items-center justify-center bg-black/85 p-2 sm:p-4 min-h-[300px] max-h-[68vh] sm:max-h-[75vh] overflow-hidden select-none touch-pan-y"
            >
              <img
                src={
                  galleryProduct.product.images?.[galleryProduct.activeIndex] ||
                  galleryProduct.product.image ||
                  galleryProduct.product.image_url
                }
                alt={`${galleryProduct.product.name} preview`}
                className="max-h-[66vh] sm:max-h-[73vh] max-w-full w-auto h-auto object-contain rounded-xl shadow-2xl transition-all duration-300"
              />

              {/* Prev / Next buttons in modal */}
              {(galleryProduct.product.images?.length || 0) > 1 && (
                <>
                  <button
                    type="button"
                    onClick={prevGalleryImage}
                    className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black/90 active:scale-90 transition shadow-lg text-xl sm:text-2xl font-bold z-20 cursor-pointer"
                    aria-label="Previous image"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    onClick={nextGalleryImage}
                    className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black/90 active:scale-90 transition shadow-lg text-xl sm:text-2xl font-bold z-20 cursor-pointer"
                    aria-label="Next image"
                  >
                    ›
                  </button>
                </>
              )}
            </div>

            {/* Thumbnails Strip (Uncropped previews) */}
            {(galleryProduct.product.images?.length || 0) > 1 && (
              <div className="border-t border-white/10 bg-[#141210] px-3 py-2 sm:px-6 sm:py-2.5">
                <div className="flex items-center justify-start sm:justify-center gap-2 sm:gap-3 overflow-x-auto py-1 scrollbar-none snap-x">
                  {galleryProduct.product.images?.map((imgUrl, idx) => {
                    const isCurrent = idx === galleryProduct.activeIndex;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setGalleryProduct((prev) =>
                            prev ? { ...prev, activeIndex: idx } : null
                          )
                        }
                        className={`relative h-14 w-20 sm:h-16 sm:w-24 flex-shrink-0 snap-center overflow-hidden rounded-lg border-2 bg-black/50 transition-all duration-200 ${isCurrent
                          ? "border-[#d8bd91] ring-2 ring-[#d8bd91]/50 scale-105"
                          : "border-white/20 opacity-60 hover:opacity-100"
                          }`}
                      >
                        <img
                          src={imgUrl}
                          alt={`Thumbnail ${idx + 1}`}
                          className="h-full w-full object-contain p-0.5"
                        />
                        {isCurrent && (
                          <div className="absolute inset-0 bg-[#d8bd91]/15 pointer-events-none" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Modal Footer with Product Summary & Action Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-white/10 bg-[#1c1917] px-4 py-2.5 sm:px-6 sm:py-3.5">
              <div className="text-left">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#d8bd91] font-semibold">
                    Price:
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-white">
                    {formatPrice(galleryProduct.product.price).text}
                  </span>
                  {(() => {
                    const discount = calculateDiscount(
                      galleryProduct.product.price,
                      galleryProduct.product.mrp
                    );
                    if (!discount.hasDiscount) return null;
                    return (
                      <>
                        <span className="text-[11px] text-white/50 line-through">
                          {discount.formattedMrp}
                        </span>
                        <span className="rounded-md bg-emerald-500/20 border border-emerald-500/40 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                          {discount.percent}% OFF
                        </span>
                      </>
                    );
                  })()}
                </div>
                {galleryProduct.product.description && (
                  <p className="text-[11px] sm:text-xs text-white/70 line-clamp-1 max-w-md mt-0.5">
                    {galleryProduct.product.description}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setShareProduct(galleryProduct.product as any)}
                  className="flex-1 sm:flex-initial text-center rounded-xl border border-white/20 px-3.5 py-2 sm:py-1.5 text-xs font-semibold text-white/90 hover:text-white active:bg-white/20 hover:bg-white/10 transition flex items-center justify-center gap-1.5 cursor-pointer"
                  title="Share this design"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="18" cy="5" r="3" />
                    <circle cx="6" cy="12" r="3" />
                    <circle cx="18" cy="19" r="3" />
                    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                  </svg>
                  <span>Share</span>
                </button>
                <button
                  type="button"
                  onClick={closeProductGallery}
                  className="flex-1 sm:flex-initial text-center rounded-xl border border-white/20 px-4 py-2 sm:py-1.5 text-xs font-semibold text-white/80 active:bg-white/20 hover:bg-white/10 transition"
                >
                  Close
                </button>
                <a
                  href={`/custom-furniture?design=${encodeURIComponent(galleryProduct.product.id)}`}
                  className="flex-1 sm:flex-initial text-center rounded-xl border border-[#d8bd91]/40 text-[#d8bd91] hover:bg-[#8b6f47]/30 px-4 py-2 sm:py-1.5 text-xs font-semibold shadow-sm transition"
                >
                  Custom
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const prod = galleryProduct.product;
                    closeProductGallery();
                    handleBuyNow(prod);
                  }}
                  className="flex-1 sm:flex-initial text-center rounded-xl bg-white hover:bg-[#f5efe6] text-[#29251f] px-5 py-2 sm:py-1.5 text-xs font-semibold shadow-sm transition flex items-center justify-center gap-1.5"
                >
                  <span>Buy Now</span>
                  <span>💳</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Razorpay Checkout & Delivery Details Modal */}
      {checkoutProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto"
          onClick={() => {
            if (!checkoutLoading) setCheckoutProduct(null);
          }}
        >
          <div
            className="relative w-full max-w-xl rounded-2xl bg-white text-[#29251f] shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#eee8de] px-4 sm:px-6 py-3.5 sm:py-4 bg-[#faf7f2] shrink-0">
              <div>
                <h3 className="text-base sm:text-lg font-serif font-semibold text-[#29251f]">
                  Complete Your Order
                </h3>
                <p className="text-xs text-gray-500">
                  Instant secure payment via Razorpay
                </p>
              </div>

              <button
                type="button"
                disabled={checkoutLoading}
                onClick={() => setCheckoutProduct(null)}
                className="h-8 w-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center transition disabled:opacity-50 text-sm"
              >
                ✕
              </button>
            </div>

            {/* Product Summary Row */}
            <div className="p-3.5 sm:p-5 border-b border-[#eee8de] bg-[#fbf9f5] flex items-center gap-3 sm:gap-4 shrink-0">
              <img
                src={checkoutProduct.image || checkoutProduct.image_url}
                alt={checkoutProduct.name}
                className="h-14 w-16 sm:h-16 sm:w-20 rounded-xl object-cover border border-[#e2dbcf] shrink-0"
              />
              <div className="flex-1 min-w-0">
                <span className="text-[10px] uppercase tracking-wider font-semibold text-[#8b6f47]">
                  {checkoutProduct.category}
                </span>
                <h4 className="text-sm font-semibold text-[#29251f] truncate">
                  {checkoutProduct.name}
                </h4>
                <p className="text-xs text-gray-500 mt-0.5">
                  Handcrafted with premium timber & finish
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[11px] text-gray-400 block">Total Amount</span>
                <span className="text-base sm:text-lg font-serif font-bold text-[#8b6f47]">
                  {checkoutProduct.price.startsWith("₹")
                    ? checkoutProduct.price
                    : `₹${Number(checkoutProduct.price.replace(/[^\d.]/g, "")).toLocaleString("en-IN")}`}
                </span>
              </div>
            </div>

            {/* Checkout Form */}
            <form onSubmit={handleProceedToPayment} className="p-4 sm:p-6 space-y-3.5 sm:space-y-4 overflow-y-auto">
              {checkoutError && (
                <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 p-3.5 text-xs space-y-1">
                  <p className="font-semibold flex items-center gap-1.5">
                    <span>⚠️</span>
                    <span>Payment Configuration Notice</span>
                  </p>
                  <p>{checkoutError}</p>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                {/* Customer Name */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={checkoutCustomer.name}
                    onChange={(e) => {
                      setCheckoutCustomer((prev) => ({ ...prev, name: e.target.value }));
                      if (checkoutErrors.name) {
                        setCheckoutErrors((prev) => ({ ...prev, name: "" }));
                      }
                    }}
                    placeholder="e.g. Rahul Sharma"
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${checkoutErrors.name
                      ? "border-red-500 bg-red-50/20"
                      : "border-gray-300 focus:border-[#8b6f47]"
                      }`}
                  />
                  {checkoutErrors.name && (
                    <p className="text-[11px] text-red-600 mt-1">{checkoutErrors.name}</p>
                  )}
                </div>

                {/* Mobile Phone */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Mobile Number <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-gray-400 border-r border-gray-200 pr-2">
                      +91
                    </span>
                    <input
                      type="tel"
                      required
                      maxLength={10}
                      value={checkoutCustomer.mobile}
                      onChange={(e) => {
                        let val = e.target.value.replace(/\D/g, "");
                        if (val.startsWith("91") && val.length > 10) {
                          val = val.slice(2);
                        } else if (val.startsWith("0") && val.length > 10) {
                          val = val.slice(1);
                        }
                        val = val.slice(0, 10);
                        setCheckoutCustomer((prev) => ({
                          ...prev,
                          mobile: val,
                        }));
                        if (checkoutErrors.mobile) {
                          setCheckoutErrors((prev) => ({ ...prev, mobile: "" }));
                        }
                      }}
                      placeholder="9876543210"
                      className={`w-full rounded-xl border pl-12 pr-3.5 py-2.5 text-sm outline-none transition ${checkoutErrors.mobile
                        ? "border-red-500 bg-red-50/20"
                        : "border-gray-300 focus:border-[#8b6f47]"
                        }`}
                    />
                  </div>
                  {checkoutErrors.mobile && (
                    <p className="text-[11px] text-red-600 mt-1">{checkoutErrors.mobile}</p>
                  )}
                </div>

                {/* Email Address */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={checkoutCustomer.email}
                    onChange={(e) => {
                      setCheckoutCustomer((prev) => ({ ...prev, email: e.target.value }));
                      if (checkoutErrors.email) {
                        setCheckoutErrors((prev) => ({ ...prev, email: "" }));
                      }
                    }}
                    placeholder="rahul@example.com"
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${checkoutErrors.email
                      ? "border-red-500 bg-red-50/20"
                      : "border-gray-300 focus:border-[#8b6f47]"
                      }`}
                  />
                  {checkoutErrors.email && (
                    <p className="text-[11px] text-red-600 mt-1">{checkoutErrors.email}</p>
                  )}
                </div>

                {/* Delivery Street Address */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Flat / House No. & Street Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={checkoutCustomer.address}
                    onChange={(e) => {
                      setCheckoutCustomer({ ...checkoutCustomer, address: e.target.value });
                      if (checkoutErrors.address) {
                        setCheckoutErrors((prev) => ({ ...prev, address: "" }));
                      }
                    }}
                    placeholder="Flat / House No., Building Name, Street, Landmark"
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${checkoutErrors.address
                      ? "border-red-500 bg-red-50/20"
                      : "border-gray-300 focus:border-[#8b6f47]"
                      }`}
                  />
                  {checkoutErrors.address && (
                    <p className="text-[11px] text-red-600 mt-1">{checkoutErrors.address}</p>
                  )}
                </div>

                {/* Country Selection */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Country <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={checkoutCustomer.country}
                    onChange={(e) => {
                      const newCountry = e.target.value;
                      setCheckoutCustomer({
                        ...checkoutCustomer,
                        country: newCountry,
                        state: "",
                        city: "",
                        customCity: "",
                      });
                      if (checkoutErrors.country) {
                        setCheckoutErrors((prev) => ({ ...prev, country: "" }));
                      }
                    }}
                    required
                    className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm outline-none transition cursor-pointer ${checkoutErrors.country
                      ? "border-red-500 bg-red-50/20"
                      : "border-gray-300 focus:border-[#8b6f47]"
                      }`}
                  >
                    <option value="">Select Country</option>
                    {checkoutCountries.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  {checkoutErrors.country && (
                    <p className="text-[11px] text-red-600 mt-1">{checkoutErrors.country}</p>
                  )}
                </div>

                {/* State Selection */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    State / Province <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={checkoutCustomer.state}
                    onChange={(e) => {
                      const newState = e.target.value;
                      setCheckoutCustomer({
                        ...checkoutCustomer,
                        state: newState,
                        city: "",
                        customCity: "",
                      });
                      if (checkoutErrors.state) {
                        setCheckoutErrors((prev) => ({ ...prev, state: "" }));
                      }
                    }}
                    disabled={!checkoutCustomer.country}
                    required
                    className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm outline-none transition cursor-pointer disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed ${checkoutErrors.state
                      ? "border-red-500 bg-red-50/20"
                      : "border-gray-300 focus:border-[#8b6f47]"
                      }`}
                  >
                    <option value="">Select State</option>
                    {checkoutAvailableStates.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  {checkoutErrors.state && (
                    <p className="text-[11px] text-red-600 mt-1">{checkoutErrors.state}</p>
                  )}
                </div>

                {/* City Selection */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    City <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={checkoutCustomer.city}
                    onChange={(e) => {
                      const newCity = e.target.value;
                      setCheckoutCustomer({
                        ...checkoutCustomer,
                        city: newCity,
                        customCity: newCity === "Other" ? checkoutCustomer.customCity : "",
                      });
                      if (checkoutErrors.city) {
                        setCheckoutErrors((prev) => ({ ...prev, city: "" }));
                      }
                    }}
                    disabled={!checkoutCustomer.state}
                    required
                    className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm outline-none transition cursor-pointer disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed ${checkoutErrors.city
                      ? "border-red-500 bg-red-50/20"
                      : "border-gray-300 focus:border-[#8b6f47]"
                      }`}
                  >
                    <option value="">Select City</option>
                    {checkoutAvailableCities.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                    <option value="Other">Other City</option>
                  </select>
                  {checkoutErrors.city && (
                    <p className="text-[11px] text-red-600 mt-1">{checkoutErrors.city}</p>
                  )}
                </div>

                {/* PIN Code */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    PIN Code <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={6}
                    value={checkoutCustomer.pincode}
                    onChange={(e) => {
                      setCheckoutCustomer({
                        ...checkoutCustomer,
                        pincode: e.target.value.replace(/\D/g, "").slice(0, 6),
                      });
                      if (checkoutErrors.pincode) {
                        setCheckoutErrors((prev) => ({ ...prev, pincode: "" }));
                      }
                    }}
                    placeholder="e.g. 313001"
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${checkoutErrors.pincode
                      ? "border-red-500 bg-red-50/20"
                      : "border-gray-300 focus:border-[#8b6f47]"
                      }`}
                  />
                  {checkoutErrors.pincode && (
                    <p className="text-[11px] text-red-600 mt-1">{checkoutErrors.pincode}</p>
                  )}
                </div>

                {/* Custom City Input when "Other" is chosen */}
                {checkoutCustomer.city === "Other" && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Specify City Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={checkoutCustomer.customCity}
                      onChange={(e) => {
                        setCheckoutCustomer({
                          ...checkoutCustomer,
                          customCity: e.target.value,
                        });
                        if (checkoutErrors.city) {
                          setCheckoutErrors((prev) => ({ ...prev, city: "" }));
                        }
                      }}
                      placeholder="Enter your city name"
                      className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#8b6f47] transition"
                    />
                  </div>
                )}
              </div>

              {/* Security & Trust Badges */}
              <div className="flex items-center justify-between pt-2 text-[11px] text-gray-500 border-t border-gray-100">
                <span className="flex items-center gap-1">
                  <span>🔒</span> 256-bit SSL Encrypted
                </span>
                <span className="flex items-center gap-1">
                  <span>🚚</span> White-Glove Delivery
                </span>
                <span className="flex items-center gap-1">
                  <span>🛡️</span> 100% Genuine Timber
                </span>
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={checkoutLoading}
                  className="w-full rounded-xl bg-[#29251f] hover:bg-[#8b6f47] text-white py-3.5 text-sm font-semibold transition flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 active:scale-98"
                >
                  {checkoutLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Connecting to Razorpay...</span>
                    </>
                  ) : (
                    <>
                      <span>Proceed to Pay</span>
                      <span>•</span>
                      <span>
                        {checkoutProduct.price.startsWith("₹")
                          ? checkoutProduct.price
                          : `₹${Number(checkoutProduct.price.replace(/[^\d.]/g, "")).toLocaleString("en-IN")}`}
                      </span>
                      <span>→</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment Success Confirmation Modal */}
      {paymentSuccess && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setPaymentSuccess(null)}
        >
          <div
            className="relative w-full max-w-md rounded-3xl bg-white text-center p-8 shadow-2xl border border-[#eee8de]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-3xl mx-auto mb-4">
              ✓
            </div>

            <h3 className="text-2xl font-serif font-bold text-[#29251f]">
              Payment Successful!
            </h3>
            <p className="text-xs text-gray-500 mt-1">
              Your order has been confirmed and placed with Gavika Furnitech.
            </p>

            <div className="mt-5 p-4 rounded-2xl bg-[#faf7f2] border border-[#eee8de] text-left space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-500">Order Number:</span>
                <span className="font-mono font-bold text-[#29251f]">
                  {paymentSuccess.orderNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Item:</span>
                <span className="font-medium text-[#29251f] truncate max-w-[200px]">
                  {paymentSuccess.productName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Amount Paid:</span>
                <span className="font-bold text-emerald-600 font-serif text-sm">
                  ₹{paymentSuccess.amount.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex justify-between border-t border-gray-200/60 pt-2 text-[11px] text-gray-400">
                <span>Razorpay Payment ID:</span>
                <span className="font-mono">{paymentSuccess.paymentId}</span>
              </div>
            </div>

            {/* Live Delivery Progress Tracker */}
            <div className="mt-4 p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200/70 text-left text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-amber-900 flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  Order Status: Confirmed
                </span>
                <span className="text-[10px] text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full font-bold">
                  Step 1 of 6
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1 text-[9px] text-center font-medium pt-1">
                <div className="bg-emerald-600 text-white rounded py-1 shadow-2xs">✓ Confirmed</div>
                <div className="bg-amber-100 text-amber-800 rounded py-1">Workshop</div>
                <div className="bg-white/80 text-gray-400 rounded py-1">QA Check</div>
                <div className="bg-white/80 text-gray-400 rounded py-1">Ready</div>
                <div className="bg-white/80 text-gray-400 rounded py-1">Dispatch</div>
                <div className="bg-white/80 text-gray-400 rounded py-1">Delivered</div>
              </div>
              <p className="text-[10px] text-amber-800/80 pt-0.5">
                Our workshop is preparing timber & materials. Admin will update fulfillment stages until delivered.
              </p>
            </div>

            {/* Direct Flow Action Buttons */}
            <div className="mt-5 space-y-2">
              <a
                href={`/account?order=${encodeURIComponent(paymentSuccess.orderNumber)}`}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#29251f] hover:bg-[#8b6f47] text-white py-3 text-xs font-semibold transition active:scale-98 shadow-sm"
              >
                <span>📦</span>
                <span>Track Live Order in My Account</span>
                <span>→</span>
              </a>

              {isAdmin && (
                <a
                  href="/admin/dashboard?tab=orders"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#f5efe6] hover:bg-[#ede3d5] text-[#3d281c] border border-[#d8c7b3] py-2.5 text-xs font-semibold transition"
                >
                  <span>⚙️</span>
                  <span>View in Admin Dashboard (Manage & Mark Delivered)</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => setPaymentSuccess(null)}
                className="w-full rounded-xl bg-white hover:bg-gray-100 text-gray-600 border border-gray-200 py-2.5 text-xs font-medium transition"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Share Modal */}
      <ProductShareModal
        product={shareProduct}
        isOpen={Boolean(shareProduct)}
        onClose={() => setShareProduct(null)}
      />
    </main>
  );
}