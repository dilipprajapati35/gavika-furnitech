"use client";

import { getCategoryIcon, getCategoryOrderIndex } from "@/utils/categories";
import AdminAboutEditor from "@/components/AdminAboutEditor";
import ProductShareModal, { ShareableProduct } from "@/components/ProductShareModal";
import {
  compressImageFile,
  compressImageFiles,
  formatBytes,
} from "@/utils/image-compression";
import {
  calculateDiscount,
  deleteProductImagesFromStorage,
  extractProductImages,
  formatPrice,
} from "@/utils/product-images";
import { createEphemeralClient, supabase } from "@/utils/supabase/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

type CustomRequest = {
  id: string;
  request_id: string;
  user_id?: string | null;
  full_name: string;
  mobile: string;
  email: string | null;
  furniture_type: string;
  room_usage: string | null;
  length: string | null;
  width: string | null;
  height: string | null;
  preferred_material: string | null;
  requirement: string | null;
  delivery_location: string | null;
  status: string;
  created_at: string;
  reference_image_url: string | null;

  catalogue_design_id: string | null;
  catalogue_design_name: string | null;
  catalogue_design_image_url: string | null;
};

type ManagedUser = {
  id: string;
  email: string;
  full_name: string;
  mobile: string;
  is_admin: boolean;
  created_at: string;
  last_sign_in_at?: string | null;
  total_requests: number;
  total_orders: number;
};

type Quotation = {
  id: string;
  request_id: string;
  quotation_number: string;
  amount: number;
  description: string | null;
  validity_days: number;
  status: "Pending" | "Approved" | "Rejected" | "Expired";
  created_at: string;
  updated_at: string;
  drawing_name: string | null;
  drawing_url: string | null;
};

type QuotationForm = {
  amount: string;
  description: string;
  validity_days: string;
  drawing_name: string;
  drawing_file: File | null;
};

type MessageState = {
  type: "success" | "error";
  text: string;
};

type OptionItem = {
  id: string;
  name: string;
};

type CatalogueProduct = {
  id: string;
  name: string;
  category: string;
  description: string | null;
  price: string;
  mrp?: string | null;
  image_url: string;
  images?: string[] | null;
  created_at?: string;
};

type AdminOrder = {
  id: string;
  order_number: string;
  user_id: string;
  request_id: string;
  quotation_id: string;
  amount: number;
  status: string;
  expected_delivery_date: string | null;
  delivery_address: string | null;
  created_at: string;
  updated_at: string;
  custom_requests?: {
    id: string;
    request_id?: string;
    full_name: string;
    mobile: string;
    email: string | null;
    furniture_type: string;
    room_usage: string | null;
    length?: string | null;
    width?: string | null;
    height?: string | null;
    preferred_material: string | null;
    requirement: string | null;
    delivery_location: string | null;
    reference_image_url: string | null;
    catalogue_design_name: string | null;
    catalogue_design_image_url: string | null;
  } | null;
  quotations?: {
    id: string;
    quotation_number: string;
    amount: number;
    description: string | null;
    validity_days: number;
    drawing_name: string | null;
    drawing_url: string | null;
  } | null;
};

const ORDER_STATUS_STAGES = [
  "Confirmed",
  "Production",
  "Quality Check",
  "Ready",
  "Out for Delivery",
  "Delivered",
] as const;

const ALL_ORDER_STATUSES = [
  "Confirmed",
  "Production",
  "Quality Check",
  "Ready",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
] as const;

function getOrderStatusBadgeClasses(status: string) {
  switch (status) {
    case "Confirmed":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "Production":
      return "bg-purple-50 text-purple-700 border-purple-200";
    case "Quality Check":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "Ready":
      return "bg-indigo-50 text-indigo-700 border-indigo-200";
    case "Out for Delivery":
      return "bg-orange-50 text-orange-700 border-orange-200";
    case "Delivered":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "Cancelled":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-gray-100 text-gray-700 border-gray-200";
  }
}

function getOrderStatusDot(status: string) {
  switch (status) {
    case "Confirmed":
      return "bg-blue-500";
    case "Production":
      return "bg-purple-500 animate-pulse";
    case "Quality Check":
      return "bg-amber-500 animate-pulse";
    case "Ready":
      return "bg-indigo-500";
    case "Out for Delivery":
      return "bg-orange-500 animate-pulse";
    case "Delivered":
      return "bg-emerald-500";
    case "Cancelled":
      return "bg-rose-500";
    default:
      return "bg-gray-400";
  }
}

function formatOrderDate(dateString: string | null | undefined) {
  if (!dateString) return "-";
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function AdminProductCard({
  product,
  onView,
  onEdit,
  onDelete,
  onShare,
}: {
  product: CatalogueProduct;
  onView: (index: number) => void;
  onEdit: () => void;
  onDelete: () => void;
  onShare?: () => void;
}) {
  const allImages = extractProductImages(product);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [imageError, setImageError] = useState(false);

  const displayImages =
    allImages.length > 0
      ? allImages
      : ([product.image_url].filter(Boolean) as string[]);

  const currentImageUrl =
    displayImages[activeImageIndex] ||
    (product.image_url && typeof product.image_url === "string" ? product.image_url : null);

  useEffect(() => {
    setImageError(false);
  }, [activeImageIndex, currentImageUrl]);

  const priceData = formatPrice(product.price);
  const discountData = calculateDiscount(product.price, product.mrp);

  return (
    <div className="group rounded-2xl bg-white border border-[#e7dccd] hover:border-[#b8956e] overflow-hidden shadow-xs hover:shadow-lg transition-all duration-300 flex flex-col justify-between">
      <div>
        {/* Image Display with Click to View Modal */}
        <div
          onClick={() => onView(activeImageIndex)}
          className="relative aspect-[4/3] bg-[#f5efe6] overflow-hidden select-none cursor-pointer group/img"
          title="Click to view full photo and details"
        >
          {currentImageUrl && !imageError ? (
            <img
              src={currentImageUrl}
              alt={product.name}
              className="w-full h-full object-cover group-hover/img:scale-105 transition-transform duration-500 ease-out"
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-[#f4efe8] text-stone-400 p-4 select-none">
              <div className="w-14 h-14 rounded-2xl bg-white/90 border border-[#e7dccd] flex items-center justify-center text-2xl shadow-2xs mb-2">
                📷
              </div>
              <span className="text-xs font-semibold text-[#7a5235]">No Image Available</span>
              <span className="text-[10px] text-stone-400 mt-0.5">Click to view details or edit</span>
            </div>
          )}

          {/* Category Badge */}
          <span className="absolute top-3 left-3 rounded-full bg-white/95 backdrop-blur-md px-3 py-1 text-xs font-semibold text-[#3d281c] shadow-xs border border-stone-200/50 pointer-events-none">
            {product.category}
          </span>

          {/* Photo Count Pill */}
          {displayImages.length > 1 && (
            <span className="absolute top-3 right-12 rounded-full bg-black/75 backdrop-blur-md text-white px-2.5 py-1 text-[11px] font-medium flex items-center gap-1.5 shadow-md pointer-events-none">
              <span>📷</span>
              <span>{displayImages.length}</span>
            </span>
          )}

          {/* Share Button (Top Right) */}
          {onShare && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onShare();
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
            <span className="rounded-full bg-white/95 backdrop-blur-xs px-3.5 py-1.5 text-xs font-semibold text-[#3d281c] shadow-md flex items-center gap-1.5">
              🔍 Click to view {displayImages.length > 1 ? `all ${displayImages.length} photos` : "details"}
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
                className="pointer-events-auto h-7 w-7 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center transition backdrop-blur-xs text-sm active:scale-95 shadow"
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
                    className={`pointer-events-auto transition-all ${idx === activeImageIndex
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
                className="pointer-events-auto h-7 w-7 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center transition backdrop-blur-xs text-sm active:scale-95 shadow"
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
          {/* Price & Status Row */}
          <div className="flex items-center justify-between gap-2 mb-2">
            {priceData.isBadge ? (
              <span className="inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200/60">
                ✨ {priceData.text}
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

            <span className="text-[11px] font-mono text-gray-400 bg-gray-50 px-2 py-0.5 rounded border border-gray-100 shrink-0">
              #{product.id.slice(0, 6)}
            </span>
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
      <div className="px-5 py-3.5 bg-[#faf7f2]/70 border-t border-[#f0e6d8] flex items-center gap-2 mt-auto">
        <button
          type="button"
          onClick={() => onView(activeImageIndex)}
          className="inline-flex items-center justify-center gap-1 py-2 px-3.5 rounded-xl text-xs font-semibold text-[#3d281c] bg-white hover:bg-[#f5efe6] border border-[#d8c7b3] transition duration-150 active:scale-98 shadow-2xs"
          title="View product details and gallery"
        >
          <span>🔍</span>
          <span>View</span>
        </button>

        <button
          type="button"
          onClick={onEdit}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold text-[#5a3927] bg-white hover:bg-[#f5efe6] border border-[#d8c7b3] transition duration-150 active:scale-98 shadow-2xs"
        >
          <svg
            className="w-3.5 h-3.5 text-[#7a5235]"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
            />
          </svg>
          <span>Edit</span>
        </button>

        <button
          type="button"
          onClick={onDelete}
          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-medium text-red-700 bg-red-50/70 hover:bg-red-100 border border-red-200 transition duration-150 active:scale-98 shadow-2xs"
          title="Delete product from catalogue"
        >
          <svg
            className="w-3.5 h-3.5 text-red-600"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
            />
          </svg>
          <span>Delete</span>
        </button>
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<
    "requests" | "orders" | "options" | "products" | "users" | "about"
  >("requests");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminCategoryFilter, setAdminCategoryFilter] = useState("All");

  const [usersList, setUsersList] = useState<ManagedUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<"All" | "Admin" | "Customer">("All");
  const [selectedUserDetails, setSelectedUserDetails] = useState<ManagedUser | null>(null);
  const [shareProduct, setShareProduct] = useState<ShareableProduct | null>(null);
  const [showAddAdminModal, setShowAddAdminModal] = useState(false);
  const [addAdminEmail, setAddAdminEmail] = useState("");
  const [addAdminLoading, setAddAdminLoading] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [currentUserEmail, setCurrentUserEmail] = useState<string>("");

  // Create User State
  const [showCreateUserModal, setShowCreateUserModal] = useState(false);
  const [createUserForm, setCreateUserForm] = useState({
    full_name: "",
    email: "",
    mobile: "",
    password: "",
    is_admin: false,
  });
  const [createUserLoading, setCreateUserLoading] = useState(false);
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [createUserError, setCreateUserError] = useState("");

  // Edit User State
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [editUserForm, setEditUserForm] = useState({
    full_name: "",
    email: "",
    mobile: "",
    newPassword: "",
    is_admin: false,
  });
  const [editUserLoading, setEditUserLoading] = useState(false);
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [editUserError, setEditUserError] = useState("");

  const [ordersList, setOrdersList] = useState<AdminOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>("All");
  const [orderSearchQuery, setOrderSearchQuery] = useState("");
  const [selectedOrderDetails, setSelectedOrderDetails] = useState<AdminOrder | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [editingDeliveryDate, setEditingDeliveryDate] = useState<string>("");

  const [productsList, setProductsList] = useState<CatalogueProduct[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [previewProduct, setPreviewProduct] = useState<{
    product: CatalogueProduct;
    activeIndex: number;
  } | null>(null);

  useEffect(() => {
    if (!previewProduct) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPreviewProduct(null);
      } else if (e.key === "ArrowLeft") {
        const imgs = extractProductImages(previewProduct.product);
        if (imgs.length > 1) {
          setPreviewProduct((prev) =>
            prev
              ? {
                ...prev,
                activeIndex: (prev.activeIndex - 1 + imgs.length) % imgs.length,
              }
              : null
          );
        }
      } else if (e.key === "ArrowRight") {
        const imgs = extractProductImages(previewProduct.product);
        if (imgs.length > 1) {
          setPreviewProduct((prev) =>
            prev
              ? {
                ...prev,
                activeIndex: (prev.activeIndex + 1) % imgs.length,
              }
              : null
          );
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [previewProduct]);
  const [authVerified, setAuthVerified] = useState(false);
  const [toast, setToast] = useState<MessageState | null>(null);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const showToast = useCallback((feedback: MessageState | null, duration = 3000) => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToast(feedback);
    if (feedback) {
      toastTimeoutRef.current = setTimeout(() => {
        setToast(null);
      }, duration);
    }
  }, []);

  const setProductFeedback = (feedback: MessageState | null) => showToast(feedback, 3000);
  const setOptionsFeedback = (feedback: MessageState | null) => showToast(feedback, 3000);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  type EditProductImageItem =
    | { id: string; type: "existing"; url: string }
    | {
        id: string;
        type: "new";
        file: File;
        preview: string;
        originalSize?: number;
        compressedSize?: number;
        savedPercentage?: number;
      };

  const [editingProduct, setEditingProduct] = useState<CatalogueProduct | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    category: "",
    description: "",
    price: "",
    mrp: "",
    images: [] as EditProductImageItem[],
  });

  // Compression loading state
  const [isCompressingImages, setIsCompressingImages] = useState(false);
  const [compressProgress, setCompressProgress] = useState({ current: 0, total: 0 });

  // Drag and drop state for Edit Product modal
  const [editDragIndex, setEditDragIndex] = useState<number | null>(null);
  const [editDragOverIndex, setEditDragOverIndex] = useState<number | null>(null);

  // Drag and drop state for Add Product form
  const [addDragIndex, setAddDragIndex] = useState<number | null>(null);
  const [addDragOverIndex, setAddDragOverIndex] = useState<number | null>(null);

  const [productForm, setProductForm] = useState({
    name: "",
    category: "",
    description: "",
    price: "Custom Quote",
    mrp: "",
    image_files: [] as File[],
    image_previews: [] as string[],
    image_stats: [] as { originalSize: number; compressedSize: number; savedPercentage: number }[],
  });

  const handleSelectProductImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles = Array.from(e.target.files || []);
    if (!rawFiles.length) return;
    e.target.value = "";

    const remainingSlots = 5 - productForm.image_files.length;
    if (remainingSlots <= 0) {
      showToast({
        type: "error",
        text: "Maximum 5 images allowed per product design.",
      });
      return;
    }

    if (rawFiles.length > remainingSlots) {
      showToast({
        type: "error",
        text: `Only ${remainingSlots} more image${remainingSlots === 1 ? "" : "s"} can be added (max 5).`,
      });
    }

    const filesToProcess = rawFiles.slice(0, remainingSlots);
    setIsCompressingImages(true);
    setCompressProgress({ current: 0, total: filesToProcess.length });

    try {
      const results = await compressImageFiles(
        filesToProcess,
        { maxWidth: 1600, maxHeight: 1600, quality: 0.82 },
        (completed, total) => setCompressProgress({ current: completed, total })
      );

      const newFiles = results.map((r) => r.file);
      const newPreviews = results.map((r) => r.previewUrl);
      const newStats = results.map((r) => ({
        originalSize: r.originalSize,
        compressedSize: r.compressedSize,
        savedPercentage: r.savedPercentage,
      }));

      setProductForm((prev) => ({
        ...prev,
        image_files: [...prev.image_files, ...newFiles],
        image_previews: [...prev.image_previews, ...newPreviews],
        image_stats: [...(prev.image_stats || []), ...newStats],
      }));

      const totalSaved = results.reduce(
        (acc, r) => acc + (r.originalSize - r.compressedSize),
        0
      );
      if (totalSaved > 0) {
        showToast({
          type: "success",
          text: `Optimized ${results.length} image(s)! Saved ${formatBytes(totalSaved)} of bandwidth.`,
        });
      }
    } catch (err) {
      console.error("Compression error:", err);
      // Fallback: use raw files if compression throws
      setProductForm((prev) => ({
        ...prev,
        image_files: [...prev.image_files, ...filesToProcess],
        image_previews: [
          ...prev.image_previews,
          ...filesToProcess.map((f) => URL.createObjectURL(f)),
        ],
      }));
    } finally {
      setIsCompressingImages(false);
    }
  };

  const handleRemoveProductImage = (idx: number) => {
    setProductForm((prev) => ({
      ...prev,
      image_files: prev.image_files.filter((_, i) => i !== idx),
      image_previews: prev.image_previews.filter((_, i) => i !== idx),
      image_stats: (prev.image_stats || []).filter((_, i) => i !== idx),
    }));
  };

  const moveProductImage = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return;
    setProductForm((prev) => {
      if (toIndex >= prev.image_files.length) return prev;
      const files = [...prev.image_files];
      const previews = [...prev.image_previews];
      const stats = [...(prev.image_stats || [])];

      const [movedFile] = files.splice(fromIndex, 1);
      const [movedPreview] = previews.splice(fromIndex, 1);
      const [movedStat] = stats.splice(fromIndex, 1);

      files.splice(toIndex, 0, movedFile);
      previews.splice(toIndex, 0, movedPreview);
      if (movedStat) stats.splice(toIndex, 0, movedStat);

      return {
        ...prev,
        image_files: files,
        image_previews: previews,
        image_stats: stats,
      };
    });
  };

  const handleSelectEditImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles = Array.from(e.target.files || []);
    if (!rawFiles.length) return;
    e.target.value = "";

    const remainingSlots = 5 - editForm.images.length;
    if (remainingSlots <= 0) {
      showToast({
        type: "error",
        text: "Maximum 5 images allowed per product.",
      });
      return;
    }

    if (rawFiles.length > remainingSlots) {
      showToast({
        type: "error",
        text: `Only ${remainingSlots} more image${remainingSlots === 1 ? "" : "s"} can be added (max 5).`,
      });
    }

    const filesToProcess = rawFiles.slice(0, remainingSlots);
    setIsCompressingImages(true);
    setCompressProgress({ current: 0, total: filesToProcess.length });

    try {
      const results = await compressImageFiles(
        filesToProcess,
        { maxWidth: 1600, maxHeight: 1600, quality: 0.82 },
        (completed, total) => setCompressProgress({ current: completed, total })
      );

      const newItems: EditProductImageItem[] = results.map((r, i) => ({
        id: `new-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
        type: "new",
        file: r.file,
        preview: r.previewUrl,
        originalSize: r.originalSize,
        compressedSize: r.compressedSize,
        savedPercentage: r.savedPercentage,
      }));

      setEditForm((prev) => ({
        ...prev,
        images: [...prev.images, ...newItems],
      }));

      const totalSaved = results.reduce(
        (acc, r) => acc + (r.originalSize - r.compressedSize),
        0
      );
      if (totalSaved > 0) {
        showToast({
          type: "success",
          text: `Optimized ${results.length} image(s)! Saved ${formatBytes(totalSaved)} of bandwidth.`,
        });
      }
    } catch (err) {
      console.error("Edit compression error:", err);
      const fallbackItems: EditProductImageItem[] = filesToProcess.map((file, i) => ({
        id: `new-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
        type: "new",
        file,
        preview: URL.createObjectURL(file),
      }));
      setEditForm((prev) => ({
        ...prev,
        images: [...prev.images, ...fallbackItems],
      }));
    } finally {
      setIsCompressingImages(false);
    }
  };

  const handleRemoveEditImage = (index: number) => {
    setEditForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  const moveEditImage = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return;
    setEditForm((prev) => {
      if (toIndex >= prev.images.length) return prev;
      const updated = [...prev.images];
      const [movedItem] = updated.splice(fromIndex, 1);
      updated.splice(toIndex, 0, movedItem);
      return {
        ...prev,
        images: updated,
      };
    });
  };

  const [requests, setRequests] = useState<CustomRequest[]>([]);
  const [quotations, setQuotations] = useState<Record<string, Quotation>>(
    {}
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [furnitureTypesList, setFurnitureTypesList] = useState<OptionItem[]>([]);
  const [materialsList, setMaterialsList] = useState<OptionItem[]>([]);
  const [newTypeName, setNewTypeName] = useState("");
  const [newMaterialName, setNewMaterialName] = useState("");
  const [optionsLoading, setOptionsLoading] = useState(false);

  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    itemName: string;
    confirmText?: string;
    loadingText?: string;
    variant?: "danger" | "primary" | "warning";
    icon?: string;
    onConfirm: () => Promise<void> | void;
    loading?: boolean;
  } | null>(null);

  const handleExecuteDelete = async () => {
    if (!deleteConfirm) return;
    setDeleteConfirm((prev) => (prev ? { ...prev, loading: true } : null));
    try {
      await deleteConfirm.onConfirm();
    } finally {
      setDeleteConfirm(null);
    }
  };

  const [selectedRequest, setSelectedRequest] =
    useState<CustomRequest | null>(null);

  const [selectedQuotation, setSelectedQuotation] =
    useState<Quotation | null>(null);

  const [quotationMode, setQuotationMode] = useState<"create" | "view">(
    "create"
  );

  const [quotationForm, setQuotationForm] = useState<QuotationForm>({
    amount: "",
    description: "",
    validity_days: "7",
    drawing_name: "",
    drawing_file: null,
  });

  const [quotationLoading, setQuotationLoading] = useState(false);

  const [quotationMessage, setQuotationMessage] =
    useState<MessageState | null>(null);

  async function getStorageSignedUrl(path: string | null) {
    if (!path) return null;

    const bucketName = "gavika-project-files";
    let storagePath = path;

    if (path.startsWith("http://") || path.startsWith("https://")) {
      const marker = "/storage/v1/object/";
      const markerIndex = path.indexOf(marker);

      if (markerIndex === -1) {
        console.error("Invalid Storage URL:", path);
        return null;
      }

      const objectPath = path
        .slice(markerIndex + marker.length)
        .split("?")[0];

      const parts = objectPath.split("/");

      if (
        parts[0] !== "public" &&
        parts[0] !== "sign" &&
        parts[0] !== "authenticated"
      ) {
        console.error("Unknown Storage URL format:", path);
        return null;
      }

      storagePath = parts.slice(2).join("/");
    }

    const { data, error } = await supabase.storage
      .from(bucketName)
      .createSignedUrl(storagePath, 60 * 60);

    if (error) {
      if (error.message !== "Object not found") {
        console.warn("Storage signed URL:", error.message);
      }
      return null;
    }

    return data?.signedUrl ?? null;
  }

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session || !session.access_token || !session.user) {
        router.replace("/login");
        return;
      }

      const { data: adminUser, error: adminError } = await supabase
        .from("admin_users")
        .select("user_id")
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (adminError || !adminUser) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      setAuthVerified(true);
      setCurrentUserId(session.user.id);
      setCurrentUserEmail(session.user.email || "");

      if (typeof window !== "undefined") {
        const tabParam = new URLSearchParams(window.location.search).get("tab");
        if (
          tabParam === "about" ||
          tabParam === "orders" ||
          tabParam === "products" ||
          tabParam === "options" ||
          tabParam === "users" ||
          tabParam === "requests"
        ) {
          setActiveTab(tabParam);
        }
      }

      const [requestsResult, quotationsResult] = await Promise.all([
        supabase
          .from("custom_requests")
          .select(`
          id,
          request_id,
          user_id,
          full_name,
          mobile,
          email,
          furniture_type,
          room_usage,
          length,
          width,
          height,
          preferred_material,
          requirement,
          delivery_location,
          status,
          created_at,
          reference_image_url,
          catalogue_design_id,
          catalogue_design_name,
          catalogue_design_image_url
        `)
          .order("created_at", { ascending: false }),

        supabase
          .from("quotations")
          .select(`
            id,
            request_id,
            quotation_number,
            amount,
            description,
            validity_days,
            status,
            created_at,
            updated_at,
            drawing_name,
            drawing_url
          `)
          .order("created_at", { ascending: false }),
      ]);

      if (requestsResult.error) {
        setError(
          "Unable to load customer requests. Please refresh and try again."
        );
        return;
      }

      if (quotationsResult.error) {
        setError(
          "Unable to load quotations. Please refresh and try again."
        );
        return;
      }

      const requestsWithSignedImages = await Promise.all(
        ((requestsResult.data || []) as CustomRequest[]).map(async (request) => ({
          ...request,
          reference_image_url: await getStorageSignedUrl(request.reference_image_url),
        }))
      );

      const quotationMap: Record<string, Quotation> = {};
      for (const quotation of (quotationsResult.data || []) as Quotation[]) {
        if (!quotationMap[quotation.request_id]) {
          quotationMap[quotation.request_id] = {
            ...quotation,
            drawing_url: await getStorageSignedUrl(quotation.drawing_url),
          };
        }
      }

      setRequests(requestsWithSignedImages);
      setQuotations(quotationMap);
    } catch {
      setError(
        "Something went wrong while loading requests. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  const loadFurnitureOptions = useCallback(async () => {
    try {
      const [typesRes, matsRes] = await Promise.all([
        supabase.from("furniture_types").select("id, name").order("name"),
        supabase.from("material_preferences").select("id, name").order("name"),
      ]);

      if (typesRes.data) {
        setFurnitureTypesList(typesRes.data);
        if (typesRes.data.length > 0) {
          setProductForm((prev) => ({
            ...prev,
            category: prev.category || typesRes.data[0].name,
          }));
        }
      }
      if (matsRes.data) {
        setMaterialsList(matsRes.data);
      }
    } catch (err) {
      console.error("Error loading options:", err);
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setProductsLoading(true);
    try {
      const { data, error: prodErr } = await supabase
        .from("products")
        .select("*")
        .order("created_at", { ascending: false });

      if (prodErr) {
        console.error("Error loading products:", prodErr.message);
      } else if (data) {
        setProductsList(
          data.map((p) => {
            const rawPrice = p.price || "Custom Quote";
            const priceParts = rawPrice.split("|||");
            const cleanPrice = priceParts[0].trim();
            const embeddedMrp = priceParts[1]?.trim() || null;
            return {
              ...p,
              price: cleanPrice,
              mrp: p.mrp || embeddedMrp || null,
            };
          })
        );
      }
    } catch (err) {
      console.error("Error loading products:", err);
    } finally {
      setProductsLoading(false);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    try {
      let rawOrders: any[] = [];
      const { data, error: ordersErr } = await supabase
        .from("orders")
        .select(`
          id,
          order_number,
          user_id,
          request_id,
          quotation_id,
          amount,
          status,
          expected_delivery_date,
          delivery_address,
          created_at,
          updated_at,
          custom_requests (
            id,
            request_id,
            full_name,
            mobile,
            email,
            furniture_type,
            room_usage,
            length,
            width,
            height,
            preferred_material,
            requirement,
            delivery_location,
            reference_image_url,
            catalogue_design_name,
            catalogue_design_image_url
          ),
          quotations (
            id,
            quotation_number,
            amount,
            description,
            validity_days,
            drawing_name,
            drawing_url
          )
        `)
        .order("created_at", { ascending: false });

      if (ordersErr || !data) {
        console.warn("Direct joined orders select failed, using resilient fallback query:", ordersErr?.message);
        const { data: directData, error: directErr } = await supabase
          .from("orders")
          .select("*")
          .order("created_at", { ascending: false });

        if (directErr || !directData) {
          console.error("Error in fallback loadOrders:", directErr);
          setOrdersList([]);
          return;
        }

        // Populate custom_requests and quotations separately
        const reqIds = directData.map((o: any) => o.request_id).filter(Boolean);
        const quoteIds = directData.map((o: any) => o.quotation_id).filter(Boolean);

        let reqMap: Record<string, any> = {};
        let quoteMap: Record<string, any> = {};

        if (reqIds.length > 0) {
          const { data: reqRows } = await supabase
            .from("custom_requests")
            .select("id, request_id, full_name, mobile, email, furniture_type, room_usage, length, width, height, preferred_material, requirement, delivery_location, reference_image_url, catalogue_design_name, catalogue_design_image_url")
            .in("id", reqIds);
          if (reqRows) {
            reqRows.forEach((r: any) => { reqMap[r.id] = r; });
          }
        }

        if (quoteIds.length > 0) {
          const { data: quoteRows } = await supabase
            .from("quotations")
            .select("id, quotation_number, amount, description, validity_days, drawing_name, drawing_url")
            .in("id", quoteIds);
          if (quoteRows) {
            quoteRows.forEach((q: any) => { quoteMap[q.id] = q; });
          }
        }

        rawOrders = directData.map((ord: any) => ({
          ...ord,
          custom_requests: ord.request_id ? reqMap[ord.request_id] || null : null,
          quotations: ord.quotation_id ? quoteMap[ord.quotation_id] || null : null,
        }));
      } else {
        rawOrders = data as any[];
      }

      const mappedOrders: AdminOrder[] = await Promise.all(
        rawOrders.map(async (ord) => {
          const rawReq = Array.isArray(ord.custom_requests)
            ? ord.custom_requests[0]
            : ord.custom_requests;
          const rawQuote = Array.isArray(ord.quotations)
            ? ord.quotations[0]
            : ord.quotations;

          let refImg = rawReq?.reference_image_url || null;
          let drawUrl = rawQuote?.drawing_url || null;

          if (refImg) {
            refImg = await getStorageSignedUrl(refImg);
          }
          if (drawUrl) {
            drawUrl = await getStorageSignedUrl(drawUrl);
          }

          return {
            ...ord,
            custom_requests: rawReq
              ? { ...rawReq, reference_image_url: refImg }
              : null,
            quotations: rawQuote
              ? { ...rawQuote, drawing_url: drawUrl }
              : null,
          };
        })
      );
      setOrdersList(mappedOrders);
    } catch (err) {
      console.error("Error in loadOrders:", err);
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  async function handleUpdateOrderStatus(orderId: string, newStatus: string) {
    setUpdatingOrderId(orderId);
    try {
      const { error: updateErr } = await supabase
        .from("orders")
        .update({
          status: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq("id", orderId);

      if (updateErr) {
        showToast({
          type: "error",
          text: `Failed to update status: ${updateErr.message}`,
        });
        return;
      }

      setOrdersList((prev) =>
        prev.map((ord) => (ord.id === orderId ? { ...ord, status: newStatus } : ord))
      );

      if (selectedOrderDetails?.id === orderId) {
        setSelectedOrderDetails((prev) =>
          prev ? { ...prev, status: newStatus } : null
        );
      }

      showToast({
        type: "success",
        text: `Order status updated to "${newStatus}"! Customer can view this progress live in their account.`,
      });
    } catch (err: any) {
      showToast({
        type: "error",
        text: err?.message || "Failed to update order status.",
      });
    } finally {
      setUpdatingOrderId(null);
    }
  }

  async function handleUpdateDeliveryDate(orderId: string, newDate: string) {
    try {
      const isoDate = newDate ? new Date(newDate).toISOString() : null;
      const { error: updateErr } = await supabase
        .from("orders")
        .update({
          expected_delivery_date: isoDate,
          updated_at: new Date().toISOString(),
        })
        .eq("id", orderId);

      if (updateErr) {
        showToast({
          type: "error",
          text: `Failed to update delivery date: ${updateErr.message}`,
        });
        return;
      }

      setOrdersList((prev) =>
        prev.map((ord) =>
          ord.id === orderId ? { ...ord, expected_delivery_date: isoDate } : ord
        )
      );

      if (selectedOrderDetails?.id === orderId) {
        setSelectedOrderDetails((prev) =>
          prev ? { ...prev, expected_delivery_date: isoDate } : null
        );
      }

      showToast({
        type: "success",
        text: "Expected delivery date updated successfully!",
      });
    } catch (err: any) {
      showToast({
        type: "error",
        text: err?.message || "Failed to update delivery date.",
      });
    }
  }

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      // 1. Attempt to fetch via RPC function get_admin_users_list
      const { data: rpcData, error: rpcErr } = await supabase.rpc("get_admin_users_list");

      if (!rpcErr && Array.isArray(rpcData)) {
        setUsersList(
          rpcData.map((u: any) => ({
            id: u.id,
            email: u.email || "",
            full_name: u.full_name || u.email?.split("@")[0] || "Customer",
            mobile: u.mobile || "-",
            is_admin: Boolean(u.is_admin),
            created_at: u.created_at || new Date().toISOString(),
            last_sign_in_at: u.last_sign_in_at || null,
            total_requests: Number(u.total_requests || 0),
            total_orders: Number(u.total_orders || 0),
          }))
        );
        return;
      }

      // 2. Resilient Fallback: Aggregate from admin_users, custom_requests, and orders tables
      const [
        { data: adminRows },
        { data: reqRows },
        { data: ordRows },
        { data: sessionData },
      ] = await Promise.all([
        supabase.from("admin_users").select("id, user_id, created_at"),
        supabase
          .from("custom_requests")
          .select("id, user_id, full_name, mobile, email, created_at"),
        supabase.from("orders").select("id, user_id, created_at"),
        supabase.auth.getSession(),
      ]);

      const adminUserIds = new Set((adminRows || []).map((r: any) => r.user_id));
      const userMap = new Map<string, ManagedUser>();

      const activeSessionUser = sessionData?.session?.user;
      if (activeSessionUser?.id) {
        userMap.set(activeSessionUser.id, {
          id: activeSessionUser.id,
          email: activeSessionUser.email || "",
          full_name:
            (activeSessionUser.user_metadata as any)?.full_name ||
            activeSessionUser.email?.split("@")[0] ||
            "Administrator",
          mobile:
            (activeSessionUser.user_metadata as any)?.mobile ||
            activeSessionUser.phone ||
            "-",
          is_admin: true,
          created_at: activeSessionUser.created_at || new Date().toISOString(),
          last_sign_in_at: activeSessionUser.last_sign_in_at || null,
          total_requests: 0,
          total_orders: 0,
        });
      }

      for (const admin of adminRows || []) {
        if (!userMap.has(admin.user_id)) {
          userMap.set(admin.user_id, {
            id: admin.user_id,
            email: `admin-${admin.user_id.slice(0, 8)}@gavika.com`,
            full_name: "Gavika Admin",
            mobile: "-",
            is_admin: true,
            created_at: admin.created_at || new Date().toISOString(),
            last_sign_in_at: null,
            total_requests: 0,
            total_orders: 0,
          });
        }
      }

      for (const req of reqRows || []) {
        const uid = req.user_id || req.email || req.id;
        const existing = userMap.get(uid);
        if (existing) {
          existing.total_requests += 1;
          if ((!existing.email || existing.email.startsWith("admin-")) && req.email) {
            existing.email = req.email;
          }
          if (existing.full_name === "Customer" || !existing.full_name) {
            if (req.full_name) existing.full_name = req.full_name;
          }
          if (existing.mobile === "-" && req.mobile) existing.mobile = req.mobile;
        } else {
          userMap.set(uid, {
            id: req.user_id || uid,
            email: req.email || "-",
            full_name: req.full_name || "Customer",
            mobile: req.mobile || "-",
            is_admin: req.user_id ? adminUserIds.has(req.user_id) : false,
            created_at: req.created_at,
            last_sign_in_at: null,
            total_requests: 1,
            total_orders: 0,
          });
        }
      }

      for (const ord of ordRows || []) {
        if (!ord.user_id) continue;
        const existing = userMap.get(ord.user_id);
        if (existing) {
          existing.total_orders += 1;
        } else {
          userMap.set(ord.user_id, {
            id: ord.user_id,
            email: "-",
            full_name: "Customer",
            mobile: "-",
            is_admin: adminUserIds.has(ord.user_id),
            created_at: ord.created_at,
            last_sign_in_at: null,
            total_requests: 0,
            total_orders: 1,
          });
        }
      }

      setUsersList(Array.from(userMap.values()));
    } catch (err: any) {
      console.error("loadUsers error:", err);
      showToast({
        type: "error",
        text: `Unable to load users: ${err?.message || "Check network"}`,
      });
    } finally {
      setUsersLoading(false);
    }
  }, [showToast]);

  const handleToggleAdminRole = (targetUser: ManagedUser) => {
    const willBeAdmin = !targetUser.is_admin;

    if (!willBeAdmin && targetUser.id === currentUserId) {
      const adminCount = usersList.filter((u) => u.is_admin).length;
      if (adminCount <= 1) {
        showToast({
          type: "error",
          text: "Cannot revoke your own administrator role when you are the only remaining administrator.",
        });
        return;
      }
    }

    setDeleteConfirm({
      isOpen: true,
      title: willBeAdmin ? "Grant Administrator Privileges" : "Revoke Administrator Role",
      itemName: targetUser.full_name || targetUser.email,
      confirmText: willBeAdmin ? "Grant Admin Access" : "Revoke Access",
      loadingText: willBeAdmin ? "Promoting..." : "Revoking...",
      variant: willBeAdmin ? "primary" : "warning",
      icon: willBeAdmin ? "👑" : "⚠️",
      message: willBeAdmin
        ? `Are you sure you want to promote "${targetUser.full_name || targetUser.email}" to Administrator? They will be granted full access to orders, quotation generation, catalog management, and admin privileges.`
        : `Are you sure you want to demote "${targetUser.full_name || targetUser.email}" back to standard Customer? They will immediately lose access to the Admin Panel.`,
      onConfirm: async () => {
        try {
          const { error: rpcErr } = await supabase.rpc("set_user_admin_role", {
            p_user_id: targetUser.id,
            p_make_admin: willBeAdmin,
          });

          if (rpcErr) {
            // Direct table fallback
            if (willBeAdmin) {
              const { error: insErr } = await supabase
                .from("admin_users")
                .insert({ user_id: targetUser.id });
              if (insErr) throw insErr;
            } else {
              const { error: delErr } = await supabase
                .from("admin_users")
                .delete()
                .eq("user_id", targetUser.id);
              if (delErr) throw delErr;
            }
          }

          showToast({
            type: "success",
            text: willBeAdmin
              ? `Successfully granted Administrator privileges to ${targetUser.full_name || targetUser.email}!`
              : `Successfully revoked Administrator role from ${targetUser.full_name || targetUser.email}.`,
          });
          loadUsers();
        } catch (err: any) {
          showToast({
            type: "error",
            text: `Failed to update user role: ${err?.message || "Unknown error"}`,
          });
        }
      },
    });
  };

  const handleAddAdminByEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = addAdminEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      showToast({
        type: "error",
        text: "Please enter a valid email address.",
      });
      return;
    }

    setAddAdminLoading(true);
    try {
      const { data: rpcRes, error: rpcErr } = await supabase.rpc(
        "add_admin_by_email",
        { p_email: cleanEmail }
      );

      if (rpcErr) {
        // Fallback: search locally in usersList
        const matched = usersList.find(
          (u) => u.email.toLowerCase() === cleanEmail
        );
        if (matched && matched.id) {
          const { error: insErr } = await supabase
            .from("admin_users")
            .insert({ user_id: matched.id });
          if (insErr) throw insErr;

          showToast({
            type: "success",
            text: `Administrator access granted to ${matched.full_name || cleanEmail}!`,
          });
          setShowAddAdminModal(false);
          setAddAdminEmail("");
          loadUsers();
          return;
        }
        throw new Error(rpcErr.message);
      }

      if (rpcRes && rpcRes.success === false) {
        showToast({
          type: "error",
          text: rpcRes.message || "No registered user found with that email.",
        });
        return;
      }

      showToast({
        type: "success",
        text: rpcRes?.message || `Admin privileges granted to ${cleanEmail}!`,
      });
      setShowAddAdminModal(false);
      setAddAdminEmail("");
      loadUsers();
    } catch (err: any) {
      showToast({
        type: "error",
        text: err?.message || "Failed to add administrator.",
      });
    } finally {
      setAddAdminLoading(false);
    }
  };

  const handleDeleteUser = (targetUser: ManagedUser) => {
    if (targetUser.id === currentUserId) {
      showToast({
        type: "error",
        text: "You cannot delete your own account while signed in.",
      });
      return;
    }

    if (targetUser.is_admin) {
      const adminCount = usersList.filter((u) => u.is_admin).length;
      if (adminCount <= 1) {
        showToast({
          type: "error",
          text: "Cannot delete the sole remaining administrator.",
        });
        return;
      }
    }

    setDeleteConfirm({
      isOpen: true,
      title: "Delete User Account",
      itemName: `${targetUser.full_name} (${targetUser.email})`,
      message: `Are you sure you want to permanently delete this user account? Their profile and any associated requests will be removed. This cannot be undone.`,
      onConfirm: async () => {
        try {
          const { error: rpcErr } = await supabase.rpc("delete_user_by_admin", {
            p_user_id: targetUser.id,
          });

          if (rpcErr) {
            // Direct fallback
            if (targetUser.is_admin) {
              await supabase
                .from("admin_users")
                .delete()
                .eq("user_id", targetUser.id);
            }
            await supabase
              .from("custom_requests")
              .delete()
              .eq("user_id", targetUser.id);
          }

          showToast({
            type: "success",
            text: `User account deleted successfully.`,
          });
          if (selectedUserDetails?.id === targetUser.id) {
            setSelectedUserDetails(null);
          }
          loadUsers();
        } catch (err: any) {
          showToast({
            type: "error",
            text: `Failed to delete user: ${err?.message || "Unknown error"}`,
          });
        }
      },
    });
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = createUserForm.full_name.trim();
    const cleanEmail = createUserForm.email.trim().toLowerCase();
    const cleanMobile = createUserForm.mobile.trim();
    const cleanPassword = createUserForm.password;
    const isNewAdmin = createUserForm.is_admin;

    if (!cleanName) {
      setCreateUserError("Full Name is required.");
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setCreateUserError("Please enter a valid email address.");
      return;
    }
    if (!cleanPassword || cleanPassword.length < 6) {
      setCreateUserError("Password must be at least 6 characters.");
      return;
    }

    setCreateUserLoading(true);
    setCreateUserError("");

    try {
      // 1. Try RPC procedure (security definer in Supabase Postgres)
      const { data: rpcRes, error: rpcErr } = await supabase.rpc(
        "create_user_by_admin",
        {
          p_email: cleanEmail,
          p_password: cleanPassword,
          p_full_name: cleanName,
          p_mobile: cleanMobile,
          p_is_admin: isNewAdmin,
        }
      );

      if (!rpcErr && rpcRes && rpcRes.success) {
        showToast({
          type: "success",
          text: `Account created successfully for ${cleanName}!`,
        });
        setShowCreateUserModal(false);
        setCreateUserForm({
          full_name: "",
          email: "",
          mobile: "",
          password: "",
          is_admin: false,
        });
        loadUsers();
        return;
      }

      if (rpcRes && rpcRes.success === false && !rpcErr) {
        setCreateUserError(rpcRes.message || "Could not create user.");
        return;
      }

      // 2. Client Fallback via ephemeral client
      const tempClient = createEphemeralClient();
      const { data: signUpData, error: signUpErr } =
        await tempClient.auth.signUp({
          email: cleanEmail,
          password: cleanPassword,
          options: {
            data: {
              full_name: cleanName,
              mobile: cleanMobile,
            },
          },
        });

      if (signUpErr) {
        setCreateUserError(signUpErr.message);
        return;
      }

      if (isNewAdmin && signUpData?.user?.id) {
        await supabase
          .from("admin_users")
          .insert({ user_id: signUpData.user.id });
      }

      showToast({
        type: "success",
        text: `Account created successfully for ${cleanName}!`,
      });
      setShowCreateUserModal(false);
      setCreateUserForm({
        full_name: "",
        email: "",
        mobile: "",
        password: "",
        is_admin: false,
      });
      loadUsers();
    } catch (err: any) {
      setCreateUserError(err?.message || "An unexpected error occurred.");
    } finally {
      setCreateUserLoading(false);
    }
  };

  const handleOpenEditModal = (targetUser: ManagedUser) => {
    setEditingUser(targetUser);
    setEditUserForm({
      full_name: targetUser.full_name || "",
      email: targetUser.email || "",
      mobile: targetUser.mobile && targetUser.mobile !== "-" ? targetUser.mobile : "",
      newPassword: "",
      is_admin: targetUser.is_admin,
    });
    setEditUserError("");
    setShowEditPassword(false);
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    const cleanName = editUserForm.full_name.trim();
    const cleanEmail = editUserForm.email.trim().toLowerCase();
    const cleanMobile = editUserForm.mobile.trim();
    const newPassword = editUserForm.newPassword;
    const targetIsAdmin = editUserForm.is_admin;

    if (!cleanName) {
      setEditUserError("Full Name cannot be empty.");
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setEditUserError("Please enter a valid email address.");
      return;
    }
    if (newPassword && newPassword.length < 6) {
      setEditUserError("Password must be at least 6 characters.");
      return;
    }

    if (editingUser.id === currentUserId && !targetIsAdmin) {
      const adminCount = usersList.filter((u) => u.is_admin).length;
      if (adminCount <= 1) {
        setEditUserError("Cannot revoke your own administrator privileges when you are the sole administrator.");
        return;
      }
    }

    setEditUserLoading(true);
    setEditUserError("");

    try {
      // 1. Try RPC procedure
      const { data: rpcRes, error: rpcErr } = await supabase.rpc(
        "update_user_details_by_admin",
        {
          p_user_id: editingUser.id,
          p_full_name: cleanName,
          p_mobile: cleanMobile,
          p_email: cleanEmail,
          p_is_admin: targetIsAdmin,
          p_password: newPassword ? newPassword : null,
        }
      );

      if (!rpcErr && rpcRes && rpcRes.success) {
        showToast({
          type: "success",
          text: `User details updated successfully for ${cleanName}!`,
        });
        setEditingUser(null);
        loadUsers();
        if (selectedUserDetails?.id === editingUser.id) {
          setSelectedUserDetails((prev) =>
            prev
              ? {
                ...prev,
                full_name: cleanName,
                email: cleanEmail,
                mobile: cleanMobile || "-",
                is_admin: targetIsAdmin,
              }
              : null
          );
        }
        return;
      }

      if (rpcRes && rpcRes.success === false && !rpcErr) {
        setEditUserError(rpcRes.message || "Failed to update user.");
        return;
      }

      // 2. Direct Fallback
      await supabase
        .from("custom_requests")
        .update({
          full_name: cleanName,
          mobile: cleanMobile,
          email: cleanEmail,
        })
        .eq("user_id", editingUser.id);

      if (targetIsAdmin !== editingUser.is_admin) {
        if (targetIsAdmin) {
          await supabase
            .from("admin_users")
            .insert({ user_id: editingUser.id });
        } else {
          await supabase
            .from("admin_users")
            .delete()
            .eq("user_id", editingUser.id);
        }
      }

      if (editingUser.id === currentUserId) {
        const updatePayload: any = {
          email: cleanEmail,
          data: {
            full_name: cleanName,
            mobile: cleanMobile,
          },
        };
        if (newPassword) updatePayload.password = newPassword;
        await supabase.auth.updateUser(updatePayload);
      }

      showToast({
        type: "success",
        text: `User details updated successfully for ${cleanName}!`,
      });
      setEditingUser(null);
      loadUsers();
      if (selectedUserDetails?.id === editingUser.id) {
        setSelectedUserDetails((prev) =>
          prev
            ? {
              ...prev,
              full_name: cleanName,
              email: cleanEmail,
              mobile: cleanMobile || "-",
              is_admin: targetIsAdmin,
            }
            : null
        );
      }
    } catch (err: any) {
      setEditUserError(err?.message || "Failed to update user.");
    } finally {
      setEditUserLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
    loadOrders();
    loadFurnitureOptions();
    loadProducts();
    loadUsers();

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get("tab");
      if (tabParam && ["requests", "orders", "options", "products", "users"].includes(tabParam)) {
        setActiveTab(tabParam as any);
      }
    }
  }, [loadRequests, loadOrders, loadFurnitureOptions, loadProducts, loadUsers]);

  async function handleAddProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!productForm.name.trim() || !productForm.category.trim()) {
      setProductFeedback({
        type: "error",
        text: "Please provide product name and select a category.",
      });
      return;
    }

    if (!productForm.image_files.length) {
      setProductFeedback({
        type: "error",
        text: "Please upload at least 1 image for the product (up to 5 images).",
      });
      return;
    }

    setProductsLoading(true);
    setProductFeedback(null);

    try {
      const uploadedUrls: string[] = [];
      for (let i = 0; i < productForm.image_files.length; i++) {
        const file = productForm.image_files[i];
        const fileExt = file.name.split(".").pop() || "webp";
        const filePath = `products/${Date.now()}-${i}-${Math.random().toString(36).substring(2, 8)}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from("gavika-project-files")
          .upload(filePath, file, {
            contentType: file.type || "image/webp",
            upsert: true,
          });

        if (uploadError) {
          throw new Error(`Failed to upload image ${i + 1}: ${uploadError.message}`);
        }

        const { data: publicUrlData } = supabase.storage
          .from("gavika-project-files")
          .getPublicUrl(filePath);

        uploadedUrls.push(publicUrlData.publicUrl);
      }

      const cleanPrice = productForm.price.trim() || "Custom Quote";
      const cleanMrp = productForm.mrp.trim() || null;
      const combinedPrice = cleanMrp ? `${cleanPrice}|||${cleanMrp}` : cleanPrice;

      const productPayload: any = {
        name: productForm.name.trim(),
        category: productForm.category,
        description: productForm.description.trim() || null,
        price: combinedPrice,
        mrp: cleanMrp,
        image_url: uploadedUrls[0],
        images: uploadedUrls,
      };

      let { data, error: insertError } = await supabase
        .from("products")
        .insert(productPayload)
        .select()
        .single();

      if (insertError && insertError.message?.toLowerCase().includes("mrp")) {
        delete productPayload.mrp;
        const retryRes = await supabase
          .from("products")
          .insert(productPayload)
          .select()
          .single();
        data = retryRes.data;
        insertError = retryRes.error;
      }

      if (insertError && insertError.message?.toLowerCase().includes("images")) {
        const fallbackPayload: any = {
          name: productForm.name.trim(),
          category: productForm.category,
          description: productForm.description.trim() || null,
          price: combinedPrice,
          image_url: uploadedUrls.join("|||"),
        };
        const fallbackRes = await supabase
          .from("products")
          .insert(fallbackPayload)
          .select()
          .single();
        data = fallbackRes.data;
        insertError = fallbackRes.error;
      }

      if (insertError) {
        throw new Error(insertError.message || "Failed to add product to database.");
      }

      if (data) {
        setProductsList((prev) => [
          {
            ...data,
            price: cleanPrice,
            mrp: cleanMrp,
          },
          ...prev,
        ]);
        setProductForm({
          name: "",
          category: furnitureTypesList[0]?.name || "",
          description: "",
          price: "Custom Quote",
          mrp: "",
          image_files: [],
          image_previews: [],
          image_stats: [],
        });
        setProductFeedback({
          type: "success",
          text: `"${data.name}" added with ${uploadedUrls.length} image(s) successfully!`,
        });
      }
    } catch (err: any) {
      setProductFeedback({
        type: "error",
        text: err.message || "Unexpected error while saving product.",
      });
    } finally {
      setProductsLoading(false);
    }
  }

  function handleDeleteProduct(
    productOrId: CatalogueProduct | string,
    fallbackName?: string
  ) {
    const targetProduct: CatalogueProduct | undefined =
      typeof productOrId === "object"
        ? productOrId
        : productsList.find((p) => p.id === productOrId);

    const productId = typeof productOrId === "string" ? productOrId : productOrId.id;
    const productName = targetProduct?.name || fallbackName || "Product";
    const imagesToDelete = targetProduct ? extractProductImages(targetProduct) : [];

    setDeleteConfirm({
      isOpen: true,
      title: "Delete Product Design",
      message: `Are you sure you want to permanently delete "${productName}" from your public catalogue? This action cannot be undone and will permanently delete all associated images from storage.`,
      itemName: productName,
      onConfirm: async () => {
        setProductsLoading(true);
        try {
          const { error: deleteError } = await supabase
            .from("products")
            .delete()
            .eq("id", productId);

          if (deleteError) {
            setProductFeedback({
              type: "error",
              text: deleteError.message || "Failed to delete product.",
            });
            return;
          }

          // Clean up related image files from Supabase Storage
          if (imagesToDelete.length > 0) {
            await deleteProductImagesFromStorage(supabase, imagesToDelete);
          }

          setProductsList((prev) => prev.filter((p) => p.id !== productId));
          setProductFeedback({
            type: "success",
            text: `Deleted "${productName}" and cleaned up image storage.`,
          });
        } catch (err: any) {
          setProductFeedback({
            type: "error",
            text: err?.message || "Failed to delete product.",
          });
        } finally {
          setProductsLoading(false);
        }
      },
    });
  }

  function handleDeleteRequest(request: CustomRequest) {
    setDeleteConfirm({
      isOpen: true,
      title: "Delete Custom Request",
      message: `Are you sure you want to permanently delete request ${request.request_id} for "${request.full_name}"? All associated quotations, orders, and uploaded customer files will also be permanently removed. This action cannot be undone.`,
      itemName: `${request.request_id} - ${request.full_name}`,
      onConfirm: async () => {
        try {
          // Clean up related orders and quotations first to prevent foreign key blocks
          await supabase.from("orders").delete().eq("request_id", request.id);
          await supabase.from("quotations").delete().eq("request_id", request.id);

          // Direct delete on custom_requests
          const { error: deleteError } = await supabase
            .from("custom_requests")
            .delete()
            .eq("id", request.id);

          if (deleteError) {
            showToast({
              type: "error",
              text: deleteError.message || "Failed to delete request.",
            });
            return;
          }

          // Delete customer reference image from storage if present
          if (request.reference_image_url) {
            await deleteProductImagesFromStorage(supabase, [
              request.reference_image_url,
            ]);
          }

          // Update UI state immediately
          setRequests((prev) => prev.filter((r) => r.id !== request.id));
          setOrdersList((prev) =>
            prev.filter((o) => o.request_id !== request.id)
          );
          setQuotations((prev) => {
            const next = { ...prev };
            delete next[request.id];
            return next;
          });

          if (selectedRequest?.id === request.id) {
            closeQuotation();
          }

          showToast({
            type: "success",
            text: `Request ${request.request_id} deleted successfully.`,
          });
        } catch (err: any) {
          showToast({
            type: "error",
            text: err?.message || "Failed to delete request.",
          });
        }
      },
    });
  }

  function openEditProduct(product: CatalogueProduct) {
    const existingImgs = extractProductImages(product);
    const discountInfo = calculateDiscount(product.price, product.mrp);
    const initialMrp =
      product.mrp || (discountInfo.hasDiscount ? discountInfo.formattedMrp : "");

    setEditingProduct(product);
    setEditForm({
      name: product.name,
      category: product.category,
      description: product.description || "",
      price: product.price,
      mrp: initialMrp,
      images: existingImgs.map((url, i) => ({
        id: `existing-${i}-${url}`,
        type: "existing" as const,
        url,
      })),
    });
  }

  function closeEditProduct() {
    setEditingProduct(null);
    setEditForm({
      name: "",
      category: "",
      description: "",
      price: "",
      mrp: "",
      images: [],
    });
    setEditDragIndex(null);
    setEditDragOverIndex(null);
  }

  async function handleUpdateProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!editingProduct) return;
    if (!editForm.name.trim()) return;

    if (editForm.images.length === 0) {
      setProductFeedback({
        type: "error",
        text: "Product must have at least 1 image (up to 5).",
      });
      return;
    }

    setProductsLoading(true);
    setProductFeedback(null);

    const originalImages = extractProductImages(editingProduct);
    const remainingExistingUrls = editForm.images
      .filter((img) => img.type === "existing")
      .map((img) => (img as { type: "existing"; url: string }).url);
    const removedImages = originalImages.filter(
      (img) => !remainingExistingUrls.includes(img)
    );

    try {
      const allUrls: string[] = [];
      for (let i = 0; i < editForm.images.length; i++) {
        const item = editForm.images[i];
        if (item.type === "existing") {
          allUrls.push(item.url);
        } else {
          const file = item.file;
          const fileExt = file.name.split(".").pop() || "webp";
          const filePath = `products/${Date.now()}-${i}-${Math.random().toString(36).substring(2, 8)}.${fileExt}`;

          const { error: uploadError } = await supabase.storage
            .from("gavika-project-files")
            .upload(filePath, file, {
              contentType: file.type || "image/webp",
              upsert: true,
            });

          if (uploadError) {
            throw new Error(`Failed to upload new image ${i + 1}: ${uploadError.message}`);
          }

          const { data: publicUrlData } = supabase.storage
            .from("gavika-project-files")
            .getPublicUrl(filePath);

          allUrls.push(publicUrlData.publicUrl);
        }
      }

      const cleanPrice = editForm.price.trim() || "Custom Quote";
      const cleanMrp = editForm.mrp.trim() || null;
      const combinedPrice = cleanMrp ? `${cleanPrice}|||${cleanMrp}` : cleanPrice;

      const updatePayload: any = {
        name: editForm.name.trim(),
        category: editForm.category.trim(),
        description: editForm.description.trim() || null,
        price: combinedPrice,
        mrp: cleanMrp,
        image_url: allUrls[0] || "",
        images: allUrls,
      };

      let { data, error: updateError } = await supabase
        .from("products")
        .update(updatePayload)
        .eq("id", editingProduct.id)
        .select()
        .single();

      if (updateError && updateError.message?.toLowerCase().includes("mrp")) {
        delete updatePayload.mrp;
        const retryRes = await supabase
          .from("products")
          .update(updatePayload)
          .eq("id", editingProduct.id)
          .select()
          .single();
        data = retryRes.data;
        updateError = retryRes.error;
      }

      if (updateError && updateError.message?.toLowerCase().includes("images")) {
        const fallbackPayload: any = {
          name: editForm.name.trim(),
          category: editForm.category.trim(),
          description: editForm.description.trim() || null,
          price: combinedPrice,
          image_url: allUrls.join("|||"),
        };
        if (cleanMrp) {
          fallbackPayload.mrp = cleanMrp;
        }
        let fallbackRes = await supabase
          .from("products")
          .update(fallbackPayload)
          .eq("id", editingProduct.id)
          .select()
          .single();

        if (fallbackRes.error && fallbackRes.error.message?.toLowerCase().includes("mrp")) {
          delete fallbackPayload.mrp;
          fallbackRes = await supabase
            .from("products")
            .update(fallbackPayload)
            .eq("id", editingProduct.id)
            .select()
            .single();
        }

        data = fallbackRes.data;
        updateError = fallbackRes.error;
      }

      if (updateError) {
        throw new Error(updateError.message || "Failed to update product.");
      }

      if (data) {
        // Purge any images removed by the admin from Supabase Storage
        if (removedImages.length > 0) {
          await deleteProductImagesFromStorage(supabase, removedImages);
        }

        setProductsList((prev) =>
          prev.map((p) =>
            p.id === data.id
              ? {
                  ...data,
                  price: cleanPrice,
                  mrp: cleanMrp,
                }
              : p
          )
        );
        closeEditProduct();
        setProductFeedback({
          type: "success",
          text: `"${data.name}" updated successfully!`,
        });
      }
    } catch (err: any) {
      setProductFeedback({
        type: "error",
        text: err.message || "Unexpected error while updating product.",
      });
    } finally {
      setProductsLoading(false);
    }
  }

  async function handleAddFurnitureType(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = newTypeName.trim();
    if (!cleanName) return;

    setOptionsLoading(true);
    setOptionsFeedback(null);

    const { data, error: insertError } = await supabase
      .from("furniture_types")
      .insert({ name: cleanName })
      .select("id, name")
      .single();

    setOptionsLoading(false);

    if (insertError) {
      setOptionsFeedback({
        type: "error",
        text: insertError.message.includes("unique")
          ? `"${cleanName}" already exists in Furniture Types.`
          : insertError.message || "Failed to add furniture type.",
      });
      return;
    }

    if (data) {
      setFurnitureTypesList((prev) =>
        [...prev, data].sort((a, b) => a.name.localeCompare(b.name))
      );
      setProductForm((prev) => ({
        ...prev,
        category: prev.category || cleanName,
      }));
      setNewTypeName("");
      setOptionsFeedback({
        type: "success",
        text: `"${cleanName}" added to Furniture Types successfully!`,
      });
    }
  }

  function handleDeleteFurnitureType(id: string, name: string) {
    setDeleteConfirm({
      isOpen: true,
      title: "Remove Furniture Type",
      message: "Are you sure you want to remove this category from the master list? It will no longer appear in custom options or product categories.",
      itemName: name,
      onConfirm: async () => {
        const { error: deleteError } = await supabase
          .from("furniture_types")
          .delete()
          .eq("id", id);

        if (deleteError) {
          setOptionsFeedback({
            type: "error",
            text: deleteError.message || "Failed to delete item.",
          });
          return;
        }

        setFurnitureTypesList((prev) => prev.filter((item) => item.id !== id));
        setOptionsFeedback({
          type: "success",
          text: `Removed "${name}" from Furniture Types.`,
        });
      },
    });
  }

  async function handleAddMaterial(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = newMaterialName.trim();
    if (!cleanName) return;

    setOptionsLoading(true);
    setOptionsFeedback(null);

    const { data, error: insertError } = await supabase
      .from("material_preferences")
      .insert({ name: cleanName })
      .select("id, name")
      .single();

    setOptionsLoading(false);

    if (insertError) {
      setOptionsFeedback({
        type: "error",
        text: insertError.message.includes("unique")
          ? `"${cleanName}" already exists in Material Preferences.`
          : insertError.message || "Failed to add material.",
      });
      return;
    }

    if (data) {
      setMaterialsList((prev) =>
        [...prev, data].sort((a, b) => a.name.localeCompare(b.name))
      );
      setNewMaterialName("");
      setOptionsFeedback({
        type: "success",
        text: `"${cleanName}" added to Material Preferences successfully!`,
      });
    }
  }

  function handleDeleteMaterial(id: string, name: string) {
    setDeleteConfirm({
      isOpen: true,
      title: "Remove Material Preference",
      message: "Are you sure you want to remove this material from the master list? It will no longer appear in customer selection.",
      itemName: name,
      onConfirm: async () => {
        const { error: deleteError } = await supabase
          .from("material_preferences")
          .delete()
          .eq("id", id);

        if (deleteError) {
          setOptionsFeedback({
            type: "error",
            text: deleteError.message || "Failed to delete item.",
          });
          return;
        }

        setMaterialsList((prev) => prev.filter((item) => item.id !== id));
        setOptionsFeedback({
          type: "success",
          text: `Removed "${name}" from Material Preferences.`,
        });
      },
    });
  }

  async function handleLogout() {
    try {
      const { error: logoutError } = await supabase.auth.signOut();

      if (logoutError) {
        setError("Unable to logout. Please try again.");
        return;
      }

      router.push("/login?logged_out=true");
    } catch {
      router.push("/login?logged_out=true");
    }
  }

  function openCreateQuotation(request: CustomRequest) {
    const existingQuotation = quotations[request.id];

    /*
      If quotation exists and is not rejected,
      open it in view mode instead of creating another one.
    */
    if (
      existingQuotation &&
      existingQuotation.status !== "Rejected" &&
      existingQuotation.status !== "Expired"
    ) {
      openViewQuotation(request, existingQuotation);
      return;
    }

    setSelectedRequest(request);
    setSelectedQuotation(null);
    setQuotationMode("create");

    setQuotationForm({
      amount: "",
      description: `Custom ${request.furniture_type} as per customer requirement.`,
      validity_days: "7",
      drawing_name: "",
      drawing_file: null,
    });

    setQuotationMessage(null);
  }

  async function openViewQuotation(
    request: CustomRequest,
    quotation: Quotation
  ) {
    let quotationForView = { ...quotation };

    if (
      quotationForView.drawing_url &&
      !quotationForView.drawing_url.startsWith("http://") &&
      !quotationForView.drawing_url.startsWith("https://")
    ) {
      const { data: signed, error: signedError } =
        await supabase.storage
          .from("gavika-project-files")
          .createSignedUrl(
            quotationForView.drawing_url,
            60 * 60
          );

      if (signedError) {
        console.error(
          "Drawing signed URL error:",
          signedError
        );
      }

      if (signed?.signedUrl) {
        quotationForView.drawing_url = signed.signedUrl;
      }
    }

    setSelectedRequest(request);
    setSelectedQuotation(quotationForView);
    setQuotationMode("view");
    setQuotationMessage(null);
  }

  function closeQuotation() {
    if (quotationLoading) return;

    setSelectedRequest(null);
    setSelectedQuotation(null);
    setQuotationMessage(null);
    setQuotationMode("create");
  }

  async function createQuotation() {
    if (!selectedRequest) return;

    setQuotationMessage(null);

    const amount = Number(quotationForm.amount);
    const validityDays = Number(quotationForm.validity_days);

    if (!quotationForm.amount.trim()) {
      setQuotationMessage({
        type: "error",
        text: "Please enter the quotation amount.",
      });
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setQuotationMessage({
        type: "error",
        text: "Please enter a valid quotation amount.",
      });
      return;
    }

    if (
      !Number.isInteger(validityDays) ||
      validityDays < 1 ||
      validityDays > 365
    ) {
      setQuotationMessage({
        type: "error",
        text: "Quotation validity must be between 1 and 365 days.",
      });
      return;
    }

    setQuotationLoading(true);

    try {
      if (!quotationForm.drawing_file) {
        setQuotationMessage({ type: "error", text: "Please select the drawing file." });
        setQuotationLoading(false);
        return;
      }
      const drawingFile = quotationForm.drawing_file;
      const allowedTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
      if (!allowedTypes.includes(drawingFile.type)) {
        setQuotationMessage({ type: "error", text: "Drawing must be JPG, PNG, WEBP or PDF." });
        setQuotationLoading(false);
        return;
      }
      if (drawingFile.size > 15 * 1024 * 1024) {
        setQuotationMessage({ type: "error", text: "Drawing file must be smaller than 15 MB." });
        setQuotationLoading(false);
        return;
      }
      let finalDrawingFile = drawingFile;
      if (drawingFile.type.startsWith("image/")) {
        try {
          const comp = await compressImageFile(drawingFile, { maxWidth: 1800, maxHeight: 1800, quality: 0.85 });
          finalDrawingFile = comp.file;
        } catch {}
      }
      const extension = finalDrawingFile.name.split(".").pop()?.toLowerCase() || "bin";
      const drawingPath = `drawings/${selectedRequest.id}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from("gavika-project-files")
        .upload(drawingPath, finalDrawingFile, {
          contentType: finalDrawingFile.type || "application/octet-stream",
          upsert: false,
        });
      if (uploadError) {
        setQuotationMessage({ type: "error", text: `Drawing upload failed: ${uploadError.message}` });
        setQuotationLoading(false);
        return;
      }
      const { data: publicUrlData } = supabase.storage
        .from("gavika-project-files")
        .getPublicUrl(drawingPath);

      const drawingUrl = publicUrlData.publicUrl;
      const drawingName = quotationForm.drawing_name.trim() || drawingFile.name;
      const { data, error: rpcError } = await supabase.rpc(
        "create_quotation",
        {
          p_request_id: selectedRequest.id,
          p_amount: amount,
          p_description: quotationForm.description.trim() || null,
          p_validity_days: validityDays,
          p_drawing_name: drawingName,
          p_drawing_url: drawingUrl,
        }
      );

      if (rpcError || !data) {
        setQuotationMessage({
          type: "error",
          text:
            rpcError?.message ||
            "Quotation could not be created. Please try again.",
        });
        return;
      }

      const newQuotation = data as Quotation;

      /*
        Save the new quotation locally so the dashboard
        immediately changes from Create to View.
      */
      setQuotations((currentQuotations) => ({
        ...currentQuotations,
        [selectedRequest.id]: newQuotation,
      }));

      setQuotationMessage({
        type: "success",
        text: `Quotation ${newQuotation.quotation_number} created successfully.`,
      });

      /*
        Update request status immediately.
      */
      setRequests((currentRequests) =>
        currentRequests.map((request) =>
          request.id === selectedRequest.id
            ? {
              ...request,
              status: "Quotation Sent",
            }
            : request
        )
      );

      /*
        After successful creation, switch modal
        to View Quotation mode.
      */
      setSelectedQuotation(newQuotation);
      setQuotationMode("view");
    } catch {
      setQuotationMessage({
        type: "error",
        text: "Something went wrong while creating the quotation.",
      });
    } finally {
      setQuotationLoading(false);
    }
  }

  function getStatusClasses(status: string) {
    switch (status) {
      case "New":
        return "bg-blue-100 text-blue-800";

      case "Quotation Sent":
        return "bg-purple-100 text-purple-800";

      case "Approved":
        return "bg-green-100 text-green-800";

      case "Rejected":
        return "bg-red-100 text-red-800";

      case "In Progress":
        return "bg-orange-100 text-orange-800";

      default:
        return "bg-gray-100 text-gray-700";
    }
  }

  function getQuotationStatusClasses(status: string) {
    switch (status) {
      case "Pending":
        return "bg-yellow-100 text-yellow-800";

      case "Approved":
        return "bg-green-100 text-green-800";

      case "Rejected":
        return "bg-red-100 text-red-800";

      case "Expired":
        return "bg-gray-100 text-gray-700";

      default:
        return "bg-gray-100 text-gray-700";
    }
  }

  const newRequests = requests.filter(
    (request) => request.status === "New"
  ).length;

  const inProgressRequests = requests.filter(
    (request) =>
      request.status !== "New" &&
      request.status !== "Quotation Sent"
  ).length;

  if (!authVerified) {
    return (
      <main className="min-h-screen bg-[#f5efe6] flex flex-col items-center justify-center p-6">
        <div className="w-12 h-12 border-3 border-[#3d281c] border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-serif font-medium text-[#3d281c]">
          Verifying security token & admin access...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f5efe6] relative">
      {/* Custom Confirmation Modal */}
      {deleteConfirm && deleteConfirm.isOpen && (
        <div
          onClick={() => !deleteConfirm.loading && setDeleteConfirm(null)}
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-[#23170f]/60 backdrop-blur-md animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-3xl p-7 shadow-2xl border border-[#e7dccd] text-center relative overflow-hidden animate-in zoom-in-95 duration-200"
            role="dialog"
            aria-modal="true"
          >
            {/* Top Close Button */}
            <button
              type="button"
              disabled={deleteConfirm.loading}
              onClick={() => setDeleteConfirm(null)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 p-2 rounded-full hover:bg-[#f7f2ea] transition"
              aria-label="Close modal"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            {/* Modal Icon Badge */}
            <div
              className={`mx-auto w-16 h-16 rounded-2xl flex items-center justify-center mb-4 shadow-sm ${deleteConfirm.variant === "primary"
                ? "bg-amber-50 border border-amber-200 text-amber-800 text-3xl"
                : deleteConfirm.variant === "warning"
                  ? "bg-orange-50 border border-orange-200 text-orange-600 text-3xl"
                  : "bg-red-50 border border-red-100 text-red-600"
                }`}
            >
              {deleteConfirm.icon ? (
                <span className="text-3xl">{deleteConfirm.icon}</span>
              ) : (
                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.75}
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
              )}
            </div>

            {/* Title & Description */}
            <h3 className="text-xl font-serif font-semibold text-[#3d281c]">
              {deleteConfirm.title}
            </h3>
            <p className="text-sm text-gray-500 mt-2 leading-relaxed max-w-sm mx-auto">
              {deleteConfirm.message}
            </p>

            {/* Action Buttons */}
            <div className="mt-6 grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                disabled={deleteConfirm.loading}
                onClick={() => setDeleteConfirm(null)}
                className="w-full py-3 px-4 rounded-xl border border-[#ded5c8] bg-white text-sm font-semibold text-gray-700 hover:bg-[#f7f2ea] hover:border-[#cfc4b4] transition active:scale-[0.98] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteConfirm.loading}
                onClick={handleExecuteDelete}
                className={`w-full py-3 px-4 rounded-xl active:scale-[0.98] text-sm font-semibold text-white flex items-center justify-center gap-2 transition disabled:opacity-50 ${deleteConfirm.variant === "primary"
                  ? "bg-[#3d281c] hover:bg-[#5a3927] shadow-lg shadow-[#3d281c]/25"
                  : deleteConfirm.variant === "warning"
                    ? "bg-amber-700 hover:bg-amber-800 shadow-lg shadow-amber-700/25"
                    : "bg-red-600 hover:bg-red-700 shadow-lg shadow-red-600/25"
                  }`}
              >
                {deleteConfirm.loading ? (
                  <>
                    <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    <span>{deleteConfirm.loadingText || "Processing..."}</span>
                  </>
                ) : (
                  <>
                    {deleteConfirm.icon ? (
                      <span>{deleteConfirm.icon}</span>
                    ) : (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    )}
                    <span>{deleteConfirm.confirmText || "Delete"}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification (Floating top-right with 2.8s auto-dismiss & progress bar) */}
      {toast && (
        <div className="fixed top-6 right-6 z-[100] max-w-sm w-full transition-all duration-300 ease-out transform translate-y-0">
          <div
            className={`relative overflow-hidden rounded-2xl border bg-white p-4 shadow-2xl backdrop-blur-sm ${toast.type === "success"
              ? "border-green-300 shadow-green-950/10"
              : "border-red-300 shadow-red-950/10"
              }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${toast.type === "success"
                  ? "bg-green-100 text-green-700"
                  : "bg-red-100 text-red-700"
                  }`}
              >
                {toast.type === "success" ? (
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                )}
              </div>
              <div className="flex-1 pt-0.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                  {toast.type === "success" ? "Success" : "Notice"}
                </p>
                <p className="text-sm font-medium text-gray-900 mt-0.5 leading-snug">
                  {toast.text}
                </p>
              </div>
              <button
                onClick={() => setToast(null)}
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition"
                aria-label="Close"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            {/* Auto-dismiss progress bar animation */}
            <div
              className={`absolute bottom-0 left-0 h-1 ${toast.type === "success" ? "bg-green-500" : "bg-red-500"
                } w-full animate-toast-progress`}
            />
          </div>
        </div>
      )}

      {/* NAVBAR */}
      <header className="sticky top-0 z-50 border-b border-[#ded5c8] bg-[#f8f5ef]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4 sm:py-5">
          <Link href="/" className="flex items-center gap-3">
            <img
              src="/Gavika-new-logo.png"
              alt="Gavika Furnitech"
              className="h-14 w-auto object-contain"
            />

            <div>
              <p className="text-xl font-semibold tracking-wide text-[#29251f]">
                Gavika Furnitech
              </p>
              <p className="text-xs tracking-[0.2em] text-[#8b6f47]">
                PREMIUM FURNITURE
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium md:flex">
            <Link href="/" className="hover:text-[#8b6f47] transition">
              Home
            </Link>

            <Link href="/furniture" className="hover:text-[#8b6f47] transition">
              Furniture
            </Link>

            <Link href="/custom-furniture" className="hover:text-[#8b6f47] transition">
              Custom Furniture
            </Link>

            <Link href="/about" className="hover:text-[#8b6f47] transition">
              About
            </Link>

            <Link href="/#contact" className="hover:text-[#8b6f47] transition">
              Contact
            </Link>

            <div className="flex items-center gap-3">
              <span className="font-semibold text-[#8b6f47] flex items-center gap-1.5">
                <span>👤</span>
                <span>Admin Dashboard</span>
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="text-xs text-gray-400 hover:text-red-600 transition"
              >
                Logout
              </button>
            </div>
          </nav>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden rounded-lg border border-[#ded5c8] px-3 py-2 text-xl"
            aria-label="Open menu"
          >
            {mobileMenuOpen ? "✕" : "☰"}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#ded5c8] bg-[#f8f5ef] px-6 py-4">
            <nav className="flex flex-col gap-4 text-sm font-medium">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className="hover:text-[#8b6f47]"
              >
                Home
              </Link>

              <Link
                href="/furniture"
                onClick={() => setMobileMenuOpen(false)}
                className="hover:text-[#8b6f47]"
              >
                Furniture
              </Link>

              <Link
                href="/custom-furniture"
                onClick={() => setMobileMenuOpen(false)}
                className="hover:text-[#8b6f47]"
              >
                Custom Furniture
              </Link>

              <Link
                href="/about"
                onClick={() => setMobileMenuOpen(false)}
                className="hover:text-[#8b6f47]"
              >
                About
              </Link>

              <Link
                href="/#contact"
                onClick={() => setMobileMenuOpen(false)}
                className="hover:text-[#8b6f47]"
              >
                Contact
              </Link>

              <div className="flex flex-col gap-2 pt-2 border-t border-[#ded5c8]">
                <span className="font-semibold text-[#8b6f47]">
                  👤 Admin Dashboard
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="text-left text-xs text-red-600 hover:underline"
                >
                  Logout
                </button>
              </div>
            </nav>
          </div>
        )}
      </header>

      {/* Dashboard */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Portal Title Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.25em] text-[#8b5e3c]">
              Administrative Portal
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#29251f] mt-1">
              Admin Dashboard
            </h1>
            <p className="text-[#625b52] mt-1 text-xs sm:text-sm">
              Manage custom requests, customer orders, catalogue products, master options, and user accounts.
            </p>
          </div>
        </div>

        {/* Tab Navigation (Touch-Friendly Horizontal Scroll on Mobile, Wrapped on Desktop) */}
        <div className="flex items-center gap-2 mb-6 sm:mb-8 border-b border-[#ded5c8] pb-3 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
          <button
            onClick={() => setActiveTab("requests")}
            className={`px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl font-medium text-xs sm:text-sm transition shrink-0 whitespace-nowrap ${activeTab === "requests"
              ? "bg-[#3d281c] text-white shadow-sm"
              : "bg-white text-gray-700 hover:bg-gray-100 border border-[#e7dccd]"
              }`}
          >
            📋 Requests ({requests.length})
          </button>

          <button
            onClick={() => {
              setActiveTab("orders");
              loadOrders();
            }}
            className={`px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl font-medium text-xs sm:text-sm transition shrink-0 whitespace-nowrap flex items-center gap-1.5 sm:gap-2 ${activeTab === "orders"
              ? "bg-[#3d281c] text-white shadow-sm"
              : "bg-white text-gray-700 hover:bg-gray-100 border border-[#e7dccd]"
              }`}
          >
            <span>📦 Orders</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] sm:text-xs font-semibold ${activeTab === "orders"
                ? "bg-[#7a5235] text-white"
                : "bg-[#f5efe6] text-[#7a5235]"
                }`}
            >
              {ordersList.length}
            </span>
          </button>

          <button
            onClick={() => {
              setActiveTab("products");
              loadProducts();
            }}
            className={`px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl font-medium text-xs sm:text-sm transition shrink-0 whitespace-nowrap ${activeTab === "products"
              ? "bg-[#3d281c] text-white shadow-sm"
              : "bg-white text-gray-700 hover:bg-gray-100 border border-[#e7dccd]"
              }`}
          >
            🛋️ Catalogue ({productsList.length})
          </button>

          <button
            onClick={() => {
              setActiveTab("options");
              loadFurnitureOptions();
            }}
            className={`px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl font-medium text-xs sm:text-sm transition shrink-0 whitespace-nowrap ${activeTab === "options"
              ? "bg-[#3d281c] text-white shadow-sm"
              : "bg-white text-gray-700 hover:bg-gray-100 border border-[#e7dccd]"
              }`}
          >
            ⚙️ Master Options
          </button>

          <button
            onClick={() => {
              setActiveTab("users");
              loadUsers();
            }}
            className={`px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl font-medium text-xs sm:text-sm transition shrink-0 whitespace-nowrap flex items-center gap-1.5 sm:gap-2 ${activeTab === "users"
              ? "bg-[#3d281c] text-white shadow-sm"
              : "bg-white text-gray-700 hover:bg-gray-100 border border-[#e7dccd]"
              }`}
          >
            <span>👥 Users</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] sm:text-xs font-semibold ${activeTab === "users"
                ? "bg-[#7a5235] text-white"
                : "bg-[#f5efe6] text-[#7a5235]"
                }`}
            >
              {usersList.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("about")}
            className={`px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl font-medium text-xs sm:text-sm transition shrink-0 whitespace-nowrap ${activeTab === "about"
              ? "bg-[#3d281c] text-white shadow-sm"
              : "bg-white text-gray-700 hover:bg-gray-100 border border-[#e7dccd]"
              }`}
          >
            📝 About Page
          </button>
        </div>

        {activeTab === "products" ? (
          /* Products Manager */
          <div className="space-y-8">
            <div>
              <h2 className="text-3xl font-serif font-semibold text-[#3d281c]">
                Catalogue Products & Designs
              </h2>
              <p className="text-gray-600 mt-1">
                Add and manage the furniture designs displayed in your public catalogue (`/furniture`).
              </p>
            </div>


            {/* Add New Product Form */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#e7dccd]">
              <h3 className="text-xl font-serif font-semibold text-[#3d281c] mb-5">
                Add New Product Design
              </h3>

              <form onSubmit={handleAddProduct} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* Name */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Product Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={productForm.name}
                      onChange={(e) =>
                        setProductForm((prev) => ({ ...prev, name: e.target.value }))
                      }
                      placeholder="e.g. Royal Chesterfield Sofa"
                      className="w-full rounded-lg border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 px-4 py-2.5 text-sm outline-none focus:border-[#7a5235]"
                    />
                  </div>

                  {/* Category */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-sm font-medium text-gray-700">
                        Category (Master) *
                      </label>
                    </div>
                    <select
                      required
                      value={productForm.category}
                      onChange={(e) =>
                        setProductForm((prev) => ({ ...prev, category: e.target.value }))
                      }
                      className="w-full rounded-lg border border-gray-300 bg-white text-gray-900 px-4 py-2.5 text-sm outline-none focus:border-[#7a5235]"
                    >
                      <option value="" disabled>
                        Select a category...
                      </option>
                      {furnitureTypesList.length === 0 ? (
                        <option value="" disabled>
                          No categories found — add in Master tab
                        </option>
                      ) : (
                        furnitureTypesList.map((type) => (
                          <option key={type.id} value={type.name}>
                            {type.name}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  {/* Selling Price */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Selling Price
                    </label>
                    <input
                      type="text"
                      value={productForm.price}
                      onChange={(e) =>
                        setProductForm((prev) => ({ ...prev, price: e.target.value }))
                      }
                      placeholder="e.g. ₹24,999 or 24999"
                      className="w-full rounded-lg border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 px-4 py-2.5 text-sm outline-none focus:border-[#7a5235]"
                    />
                    <p className="text-[11px] text-gray-400 mt-0.5">Price customer actually pays</p>
                  </div>

                  {/* MRP (Original Price) */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      MRP (Original Price)
                    </label>
                    <input
                      type="text"
                      value={productForm.mrp}
                      onChange={(e) =>
                        setProductForm((prev) => ({ ...prev, mrp: e.target.value }))
                      }
                      placeholder="e.g. ₹31,999 or 31999"
                      className="w-full rounded-lg border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 px-4 py-2.5 text-sm outline-none focus:border-[#7a5235]"
                    />
                    <p className="text-[11px] text-gray-400 mt-0.5">Shown with strikethrough (optional)</p>
                  </div>
                </div>

                {/* Live Discount Calculator Preview */}
                {(() => {
                  const discount = calculateDiscount(productForm.price, productForm.mrp);
                  if (!discount.hasDiscount) return null;
                  return (
                    <div className="flex items-center gap-2 p-3 rounded-xl bg-[#fbf5ed] border border-[#e7dccd] text-xs font-semibold text-[#8b5e3c]">
                      <span>🏷️</span>
                      <span>
                        Discount Preview: <strong className="text-emerald-700">{discount.percent}% OFF</strong> • Customer saves {discount.formattedSavings} (Selling Price: {discount.formattedPrice} | MRP: {discount.formattedMrp})
                      </span>
                    </div>
                  );
                })()}

                {/* Description */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Short Description
                  </label>
                  <textarea
                    rows={2}
                    value={productForm.description}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, description: e.target.value }))
                    }
                    placeholder="Short description of the furniture piece and its highlights..."
                    className="w-full rounded-lg border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 px-4 py-2.5 text-sm outline-none focus:border-[#7a5235]"
                  />
                </div>

                {/* Image Section (Max 5 images) */}
                <div className="p-4 rounded-xl bg-[#faf7f2] border border-[#e7dccd] space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">
                        Product Images (Upload up to 5) *
                      </label>
                      <p className="text-xs text-gray-500 mt-0.5">
                        First image is the <strong>Cover</strong>. Drag photos to reorder, or use ◀ ▶ buttons.
                      </p>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-white border border-[#ded5c8] text-[#7a5235]">
                      {productForm.image_files.length} / 5 Selected
                    </span>
                  </div>

                  {isCompressingImages && (
                    <div className="flex items-center justify-center gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium animate-pulse">
                      <svg className="animate-spin h-4 w-4 text-amber-600" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <span>Optimizing & compressing images ({compressProgress.current}/{compressProgress.total})...</span>
                    </div>
                  )}

                  {productForm.image_files.length < 5 && (
                    <label className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-[#cfc3b3] rounded-xl bg-white hover:bg-[#fbf9f6] cursor-pointer transition">
                      <span className="text-2xl mb-1">📸</span>
                      <span className="text-xs font-semibold text-[#5a3927]">
                        Click to select images (JPG, PNG, WEBP)
                      </span>
                      <span className="text-[11px] text-gray-400 mt-0.5">
                        Photos auto-compress to ~150 KB WebP to keep storage lightweight & fast
                      </span>
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleSelectProductImages}
                        className="hidden"
                      />
                    </label>
                  )}

                  {productForm.image_previews.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2">
                      {productForm.image_previews.map((previewUrl, idx) => {
                        const isCover = idx === 0;
                        const isDragging = addDragIndex === idx;
                        const isOver = addDragOverIndex === idx;

                        return (
                          <div
                            key={idx}
                            draggable
                            onDragStart={(e) => {
                              setAddDragIndex(idx);
                              e.dataTransfer.effectAllowed = "move";
                              e.dataTransfer.setData("text/plain", `${idx}`);
                            }}
                            onDragOver={(e) => {
                              e.preventDefault();
                              e.dataTransfer.dropEffect = "move";
                              if (addDragOverIndex !== idx) setAddDragOverIndex(idx);
                            }}
                            onDragLeave={() => {
                              if (addDragOverIndex === idx) setAddDragOverIndex(null);
                            }}
                            onDragEnd={() => {
                              setAddDragIndex(null);
                              setAddDragOverIndex(null);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              if (addDragIndex !== null && addDragIndex !== idx) {
                                moveProductImage(addDragIndex, idx);
                              }
                              setAddDragIndex(null);
                              setAddDragOverIndex(null);
                            }}
                            className={`relative group rounded-xl overflow-hidden aspect-square bg-gray-100 transition-all select-none cursor-grab active:cursor-grabbing ${isDragging
                              ? "opacity-40 scale-95 ring-2 ring-dashed ring-[#7a5235]"
                              : isOver
                                ? "ring-2 ring-[#7a5235] scale-105 shadow-md"
                                : "border border-gray-200 shadow-2xs hover:shadow-sm"
                              }`}
                            title="Drag to reorder"
                          >
                            <img
                              src={previewUrl}
                              alt={`Preview ${idx + 1}`}
                              className="w-full h-full object-cover pointer-events-none"
                            />

                            {/* Badge */}
                            <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                              {isCover ? (
                                <span className="bg-[#3d281c] text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow flex items-center gap-0.5">
                                  <span>★</span>
                                  <span>Cover</span>
                                </span>
                              ) : (
                                <span className="bg-black/60 backdrop-blur-xs text-white text-[9px] font-semibold px-1.5 py-0.5 rounded shadow">
                                  #{idx + 1}
                                </span>
                              )}
                            </div>

                            {/* Compression Savings Badge */}
                            {productForm.image_stats?.[idx] && (
                              <div className="absolute top-1.5 right-1.5">
                                <span className="bg-emerald-600/90 backdrop-blur-xs text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow">
                                  {formatBytes(productForm.image_stats[idx].compressedSize)} (-{productForm.image_stats[idx].savedPercentage}%)
                                </span>
                              </div>
                            )}

                            {/* Controls Bar */}
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-1 sm:p-1.5 flex items-center justify-between opacity-90 group-hover:opacity-100 transition">
                              <div className="flex items-center gap-1">
                                {idx > 0 && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      moveProductImage(idx, idx - 1);
                                    }}
                                    className="w-5 h-5 rounded bg-white/90 hover:bg-white text-gray-800 text-[10px] font-bold flex items-center justify-center shadow transition active:scale-90"
                                    title="Move left"
                                  >
                                    ◀
                                  </button>
                                )}
                                {idx < productForm.image_previews.length - 1 && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      moveProductImage(idx, idx + 1);
                                    }}
                                    className="w-5 h-5 rounded bg-white/90 hover:bg-white text-gray-800 text-[10px] font-bold flex items-center justify-center shadow transition active:scale-90"
                                    title="Move right"
                                  >
                                    ▶
                                  </button>
                                )}
                                {!isCover && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      moveProductImage(idx, 0);
                                    }}
                                    className="px-1.5 py-0.5 rounded bg-white/90 hover:bg-white text-[#7a5235] text-[9px] font-bold shadow transition active:scale-90"
                                    title="Set as cover photo"
                                  >
                                    Set Cover
                                  </button>
                                )}
                              </div>

                              <span className="text-[10px] text-white/80 font-mono tracking-tighter cursor-grab">
                                ⠿
                              </span>
                            </div>

                            {/* Delete Button */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveProductImage(idx);
                              }}
                              className="absolute top-1.5 right-1.5 bg-red-600 hover:bg-red-700 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs shadow transition active:scale-90"
                              title="Remove image"
                            >
                              ✕
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={productsLoading}
                    className="rounded-lg bg-[#5a3927] text-white px-6 py-2.5 text-sm font-medium hover:bg-[#432a1e] transition disabled:opacity-50"
                  >
                    {productsLoading ? "Adding..." : "+ Add Product to Catalogue"}
                  </button>
                </div>
              </form>
            </div>

            {/* Products List */}
            <div className="space-y-4">
              {(() => {
                const rawCategories = Array.from(new Set(productsList.map((p) => p.category).filter(Boolean)));
                rawCategories.sort((a, b) => {
                  const orderA = getCategoryOrderIndex(a);
                  const orderB = getCategoryOrderIndex(b);
                  if (orderA !== orderB) return orderA - orderB;
                  return a.localeCompare(b);
                });
                const uniqueCategories = ["All", ...rawCategories];

                const groupedAdminCategories = Array.from(
                  productsList.reduce((map, p) => {
                    const cat = p.category?.trim() || "Other";
                    if (!map.has(cat)) map.set(cat, []);
                    map.get(cat)!.push(p);
                    return map;
                  }, new Map<string, CatalogueProduct[]>()).entries()
                )
                  .map(([categoryName, products]) => ({ categoryName, products }))
                  .sort((a, b) => {
                    const orderA = getCategoryOrderIndex(a.categoryName);
                    const orderB = getCategoryOrderIndex(b.categoryName);
                    if (orderA !== orderB) return orderA - orderB;
                    return a.categoryName.localeCompare(b.categoryName);
                  });

                const displayedProducts =
                  adminCategoryFilter === "All"
                    ? groupedAdminCategories.flatMap((g) => g.products)
                    : productsList.filter(
                      (p) =>
                        p.category?.trim().toLowerCase() ===
                        adminCategoryFilter.trim().toLowerCase()
                    );

                return (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-xl font-serif font-semibold text-[#3d281c]">
                          Current Products ({productsList.length})
                        </h3>
                        <p className="text-xs text-gray-500 mt-0.5">
                          Filter catalogue designs by category:
                        </p>
                      </div>

                      <button
                        onClick={loadProducts}
                        className="rounded-lg border border-[#e7dccd] bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                      >
                        Refresh
                      </button>
                    </div>

                    {/* Ecommerce Category Filter Bar */}
                    <div className="flex items-center gap-2 border-b border-[#ded5c8] pb-3 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
                      {uniqueCategories.map((cat) => {
                        const count =
                          cat === "All"
                            ? productsList.length
                            : productsList.filter(
                              (p) =>
                                p.category?.trim().toLowerCase() ===
                                cat.trim().toLowerCase()
                            ).length;
                        const isSelected = adminCategoryFilter === cat;

                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setAdminCategoryFilter(cat)}
                            className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition shrink-0 whitespace-nowrap ${isSelected
                              ? "bg-[#3d281c] text-white shadow-sm"
                              : "bg-white text-gray-700 hover:bg-gray-100 border border-[#e7dccd]"
                              }`}
                          >
                            <span className="text-base">{getCategoryIcon(cat)}</span>
                            <span>{cat}</span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] sm:text-xs font-semibold ${isSelected
                                ? "bg-[#7a5235] text-white"
                                : "bg-[#f5efe6] text-[#7a5235]"
                                }`}
                            >
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {displayedProducts.length === 0 ? (
                      <div className="rounded-2xl bg-white border border-[#e7dccd] p-12 text-center text-gray-500">
                        <p className="text-base font-medium">No products found in category &ldquo;{adminCategoryFilter}&rdquo;.</p>
                        <button
                          type="button"
                          onClick={() => setAdminCategoryFilter("All")}
                          className="mt-3 text-xs text-[#8b5e3c] font-semibold hover:underline"
                        >
                          View all products →
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {displayedProducts.map((product) => (
                          <AdminProductCard
                            key={product.id}
                            product={product}
                            onView={(index) =>
                              setPreviewProduct({ product, activeIndex: index })
                            }
                            onEdit={() => openEditProduct(product)}
                            onDelete={() => handleDeleteProduct(product)}
                            onShare={() => setShareProduct(product as any)}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        ) : activeTab === "options" ? (
          /* Form Options Manager */
          <div className="space-y-8">
            <div>
              <h2 className="text-3xl font-serif font-semibold text-[#3d281c]">
                Master Options Management
              </h2>
              <p className="text-gray-600 mt-1">
                Configure master Furniture Types / Categories (used across the product catalogue and custom furniture forms) and Material Preferences.
              </p>
            </div>


            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Furniture Types Management */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#e7dccd] space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xl font-serif font-semibold text-[#3d281c]">
                      Furniture Types / Product Categories
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Powers the category dropdown in Product Catalogue and custom request form.
                    </p>
                  </div>
                  <span className="rounded-full bg-[#f5efe6] text-[#7a5235] px-3 py-1 text-xs font-semibold">
                    {furnitureTypesList.length} Types
                  </span>
                </div>

                {/* Add New Type Form */}
                <form onSubmit={handleAddFurnitureType} className="flex gap-2">
                  <input
                    type="text"
                    value={newTypeName}
                    onChange={(e) => setNewTypeName(e.target.value)}
                    placeholder="Add new type (e.g. Bookshelf)"
                    disabled={optionsLoading}
                    className="flex-1 rounded-lg border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 px-4 py-2.5 text-sm outline-none focus:border-[#7a5235]"
                  />
                  <button
                    type="submit"
                    disabled={optionsLoading || !newTypeName.trim()}
                    className="rounded-lg bg-[#5a3927] text-white px-5 py-2.5 text-sm font-medium hover:bg-[#432a1e] transition disabled:opacity-50 shrink-0"
                  >
                    Add Type
                  </button>
                </form>

                {/* List */}
                <div className="divide-y divide-gray-100 max-h-[420px] overflow-y-auto">
                  {furnitureTypesList.length === 0 ? (
                    <p className="text-sm text-gray-500 py-6 text-center">
                      No custom furniture types found.
                    </p>
                  ) : (
                    furnitureTypesList.map((item) => (
                      <div
                        key={item.id}
                        className="py-3 flex items-center justify-between hover:bg-[#faf7f2] px-3 rounded-lg transition"
                      >
                        <span className="text-sm font-medium text-gray-800">
                          {item.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteFurnitureType(item.id, item.name)}
                          className="text-xs text-red-600 hover:text-red-800 px-2 py-1 rounded hover:bg-red-50 transition"
                        >
                          Delete
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Material Preferences Management */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#e7dccd] space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xl font-serif font-semibold text-[#3d281c]">
                      Material Preferences
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Visible in the customer &ldquo;Material Preference&rdquo; dropdown.
                    </p>
                  </div>
                  <span className="rounded-full bg-[#f5efe6] text-[#7a5235] px-3 py-1 text-xs font-semibold">
                    {materialsList.length} Materials
                  </span>
                </div>

                {/* Add New Material Form */}
                <form onSubmit={handleAddMaterial} className="flex gap-2">
                  <input
                    type="text"
                    value={newMaterialName}
                    onChange={(e) => setNewMaterialName(e.target.value)}
                    placeholder="Add new material (e.g. Teak Wood)"
                    disabled={optionsLoading}
                    className="flex-1 rounded-lg border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 px-4 py-2.5 text-sm outline-none focus:border-[#7a5235]"
                  />
                  <button
                    type="submit"
                    disabled={optionsLoading || !newMaterialName.trim()}
                    className="rounded-lg bg-[#5a3927] text-white px-5 py-2.5 text-sm font-medium hover:bg-[#432a1e] transition disabled:opacity-50 shrink-0"
                  >
                    Add Material
                  </button>
                </form>

                {/* List */}
                <div className="divide-y divide-gray-100 max-h-[420px] overflow-y-auto">
                  {materialsList.length === 0 ? (
                    <p className="text-sm text-gray-500 py-6 text-center">
                      No materials found.
                    </p>
                  ) : (
                    materialsList.map((item) => (
                      <div
                        key={item.id}
                        className="py-3 flex items-center justify-between hover:bg-[#faf7f2] px-3 rounded-lg transition"
                      >
                        <span className="text-sm font-medium text-gray-800">
                          {item.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteMaterial(item.id, item.name)}
                          className="text-xs text-red-600 hover:text-red-800 px-2 py-1 rounded hover:bg-red-50 transition"
                        >
                          Delete
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : activeTab === "orders" ? (
          /* Customer Orders Tab Content */
          <div className="space-y-8">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-3xl font-serif font-semibold text-[#3d281c]">
                  Customer Orders & Fulfillment Tracking
                </h2>
                <p className="text-gray-600 mt-1 text-sm">
                  Track live orders placed when customers approve quotations. Update production stages (visible in real-time on customer account), manage target delivery dates, and review CAD drawings.
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadOrders()}
                disabled={ordersLoading}
                className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#ded5c8] bg-white text-sm font-semibold text-gray-700 hover:bg-[#faf7f2] hover:border-[#cfc4b4] transition disabled:opacity-50 shadow-xs"
              >
                <svg
                  className={`w-4 h-4 text-[#7a5235] ${ordersLoading ? "animate-spin" : ""}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
                <span>{ordersLoading ? "Refreshing..." : "Refresh Orders"}</span>
              </button>
            </div>

            {/* Metrics Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white rounded-2xl p-4 border border-[#e7dccd] shadow-xs">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Orders</p>
                <p className="text-2xl font-serif font-bold text-[#3d281c] mt-2">{ordersList.length}</p>
                <p className="text-xs text-gray-500 mt-1">Confirmed & Active</p>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-[#e7dccd] shadow-xs">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Value</p>
                <p className="text-2xl font-serif font-bold text-[#7a5235] mt-2">
                  ₹{ordersList.filter(o => o.status !== "Cancelled").reduce((sum, o) => sum + (Number(o.amount) || 0), 0).toLocaleString("en-IN")}
                </p>
                <p className="text-xs text-gray-500 mt-1">Confirmed revenue</p>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-[#e7dccd] shadow-xs">
                <p className="text-xs font-semibold text-amber-700 uppercase tracking-wider">In Production / QA</p>
                <p className="text-2xl font-serif font-bold text-amber-900 mt-2">
                  {ordersList.filter(o => o.status === "Production" || o.status === "Quality Check").length}
                </p>
                <p className="text-xs text-amber-600 mt-1">Workshop active</p>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-[#e7dccd] shadow-xs">
                <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wider">Ready / Dispatched</p>
                <p className="text-2xl font-serif font-bold text-indigo-900 mt-2">
                  {ordersList.filter(o => o.status === "Ready" || o.status === "Out for Delivery").length}
                </p>
                <p className="text-xs text-indigo-600 mt-1">Transit / Dispatch</p>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-[#e7dccd] shadow-xs col-span-2 lg:col-span-1">
                <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">Delivered</p>
                <p className="text-2xl font-serif font-bold text-emerald-900 mt-2">
                  {ordersList.filter(o => o.status === "Delivered").length}
                </p>
                <p className="text-xs text-emerald-600 mt-1">Completed orders</p>
              </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="bg-white rounded-2xl p-4 border border-[#e7dccd] shadow-xs space-y-4">
              {/* Status Pills (Touch-scrollable on mobile) */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-2 px-2 sm:mx-0 sm:px-0 sm:flex-wrap">
                {[
                  { key: "All", label: "All Orders", count: ordersList.length },
                  { key: "Confirmed", label: "Confirmed", count: ordersList.filter(o => o.status === "Confirmed").length },
                  { key: "Production", label: "In Production", count: ordersList.filter(o => o.status === "Production").length },
                  { key: "Quality Check", label: "Quality Check", count: ordersList.filter(o => o.status === "Quality Check").length },
                  { key: "Ready", label: "Ready", count: ordersList.filter(o => o.status === "Ready").length },
                  { key: "Out for Delivery", label: "Out for Delivery", count: ordersList.filter(o => o.status === "Out for Delivery").length },
                  { key: "Delivered", label: "Delivered", count: ordersList.filter(o => o.status === "Delivered").length },
                  { key: "Cancelled", label: "Cancelled", count: ordersList.filter(o => o.status === "Cancelled").length },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setOrderStatusFilter(tab.key)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium transition flex items-center gap-1.5 shrink-0 whitespace-nowrap ${orderStatusFilter === tab.key
                      ? "bg-[#3d281c] text-white shadow-xs"
                      : "bg-[#f5efe6] text-gray-700 hover:bg-[#ede3d5]"
                      }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${orderStatusFilter === tab.key
                        ? "bg-white/20 text-white"
                        : "bg-white text-gray-600"
                        }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                ))}
              </div>

              {/* Search Bar */}
              <div className="relative">
                <input
                  type="text"
                  value={orderSearchQuery}
                  onChange={(e) => setOrderSearchQuery(e.target.value)}
                  placeholder="Search orders by Order #, Customer Name, Mobile, Email, or Furniture Type..."
                  className="w-full rounded-xl border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 pl-10 pr-4 py-2.5 text-sm outline-none focus:border-[#7a5235]"
                />
                <svg
                  className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
                {orderSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setOrderSearchQuery("")}
                    className="absolute right-3 top-3 text-xs text-gray-400 hover:text-gray-600"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {/* Orders Table */}
            <div className="bg-white rounded-2xl shadow-sm border border-[#e7dccd] overflow-hidden">
              {ordersLoading ? (
                <div className="p-12 text-center text-gray-500 space-y-3">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7a5235] mx-auto"></div>
                  <p className="text-sm">Loading customer orders...</p>
                </div>
              ) : (() => {
                const filtered = ordersList.filter((ord) => {
                  const matchesFilter =
                    orderStatusFilter === "All" || ord.status === orderStatusFilter;
                  if (!matchesFilter) return false;

                  if (!orderSearchQuery.trim()) return true;
                  const q = orderSearchQuery.toLowerCase();
                  const orderNum = (ord.order_number || "").toLowerCase();
                  const custName = (ord.custom_requests?.full_name || "").toLowerCase();
                  const custPhone = (ord.custom_requests?.mobile || "").toLowerCase();
                  const custEmail = (ord.custom_requests?.email || "").toLowerCase();
                  const furnType = (ord.custom_requests?.furniture_type || "").toLowerCase();
                  const quoteNum = (ord.quotations?.quotation_number || "").toLowerCase();

                  return (
                    orderNum.includes(q) ||
                    custName.includes(q) ||
                    custPhone.includes(q) ||
                    custEmail.includes(q) ||
                    furnType.includes(q) ||
                    quoteNum.includes(q)
                  );
                });

                if (filtered.length === 0) {
                  return (
                    <div className="p-12 text-center space-y-3">
                      <div className="w-14 h-14 mx-auto rounded-full bg-[#f5efe6] flex items-center justify-center text-2xl">
                        📦
                      </div>
                      <h4 className="text-lg font-serif font-semibold text-[#3d281c]">
                        No Customer Orders Found
                      </h4>
                      <p className="text-sm text-gray-500 max-w-md mx-auto">
                        {orderSearchQuery || orderStatusFilter !== "All"
                          ? "No orders match the current filter or search criteria."
                          : "Orders are created automatically when a customer approves a quotation from their account portal."}
                      </p>
                    </div>
                  );
                }

                return (
                  <>
                    {/* Desktop Table View */}
                    <div className="hidden lg:block overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-[#f5efe6] text-[#3d281c] font-semibold text-xs border-b border-[#ded5c8]">
                          <tr>
                            <th className="text-left px-5 py-4">Order # & Date</th>
                            <th className="text-left px-5 py-4">Customer</th>
                            <th className="text-left px-5 py-4">Item & Drawing</th>
                            <th className="text-left px-5 py-4">Delivery & Target</th>
                            <th className="text-left px-5 py-4">Amount</th>
                            <th className="text-left px-5 py-4">Live Status & Update</th>
                            <th className="text-left px-5 py-4">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {filtered.map((ord) => {
                            const req = ord.custom_requests;
                            const quote = ord.quotations;

                            return (
                              <tr
                                key={ord.id}
                                className="hover:bg-[#faf7f2] transition-colors"
                              >
                                {/* Order Number & Date */}
                                <td className="px-5 py-4">
                                  <span className="font-semibold text-[#7a5235] block font-mono">
                                    {ord.order_number}
                                  </span>
                                  <span className="text-xs text-gray-500 block mt-0.5">
                                    {formatOrderDate(ord.created_at)}
                                  </span>
                                  {quote?.quotation_number && (
                                    <span className="text-[10px] text-gray-400 block font-mono">
                                      Quote: {quote.quotation_number}
                                    </span>
                                  )}
                                </td>

                                {/* Customer */}
                                <td className="px-5 py-4">
                                  <div className="font-medium text-gray-900">
                                    {(ord as any).customer_name || req?.full_name || "Customer"}
                                  </div>
                                  {((ord as any).customer_mobile || req?.mobile) && (
                                    <a
                                      href={`tel:${(ord as any).customer_mobile || req?.mobile}`}
                                      className="text-xs text-[#7a5235] hover:underline flex items-center gap-1 mt-0.5"
                                    >
                                      <span>📞</span>
                                      <span>{(ord as any).customer_mobile || req?.mobile}</span>
                                    </a>
                                  )}
                                  {((ord as any).customer_email || req?.email) && (
                                    <a
                                      href={`mailto:${(ord as any).customer_email || req?.email}`}
                                      className="text-[11px] text-gray-500 hover:underline block truncate max-w-[180px]"
                                      title={(ord as any).customer_email || req?.email}
                                    >
                                      {(ord as any).customer_email || req?.email}
                                    </a>
                                  )}
                                </td>

                                {/* Item & Specs */}
                                <td className="px-5 py-4">
                                  <div className="font-medium text-gray-800">
                                    {(ord as any).product_name || req?.catalogue_design_name || req?.furniture_type || "Custom Furniture"}
                                  </div>
                                  {req?.catalogue_design_name && (ord as any).product_name && (
                                    <span className="text-xs text-[#7a5235] block">
                                      {req.catalogue_design_name}
                                    </span>
                                  )}
                                  {quote?.drawing_url ? (
                                    <a
                                      href={quote.drawing_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[11px] text-[#7a5235] hover:underline font-semibold mt-1 bg-[#f5efe6] px-2 py-0.5 rounded"
                                    >
                                      <span>📐</span>
                                      <span>CAD Drawing</span>
                                    </a>
                                  ) : (
                                    <span className="text-[11px] text-gray-400 block mt-0.5">
                                      No CAD attached
                                    </span>
                                  )}
                                </td>

                                {/* Delivery */}
                                <td className="px-5 py-4">
                                  <div className="text-xs text-gray-800 max-w-[200px] truncate" title={ord.delivery_address || req?.delivery_location || ""}>
                                    📍 {ord.delivery_address || req?.delivery_location || "Not specified"}
                                  </div>
                                  <div className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                                    <span>📅 Target:</span>
                                    <span className="font-medium text-gray-700">
                                      {formatOrderDate(ord.expected_delivery_date)}
                                    </span>
                                  </div>
                                </td>

                                {/* Amount */}
                                <td className="px-5 py-4 whitespace-nowrap">
                                  <span className="font-serif font-bold text-[#3d281c] text-base">
                                    ₹{Number(ord.amount).toLocaleString("en-IN")}
                                  </span>
                                </td>

                                {/* Live Status & Quick Selector */}
                                <td className="px-5 py-4">
                                  <div className="space-y-1.5">
                                    <div>
                                      <span
                                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${getOrderStatusBadgeClasses(
                                          ord.status
                                        )}`}
                                      >
                                        <span
                                          className={`h-2 w-2 rounded-full ${getOrderStatusDot(
                                            ord.status
                                          )}`}
                                        />
                                        <span>{ord.status}</span>
                                      </span>
                                    </div>

                                    {/* Quick Stage Dropdown */}
                                    <select
                                      value={ord.status}
                                      disabled={updatingOrderId === ord.id}
                                      onChange={(e) =>
                                        handleUpdateOrderStatus(ord.id, e.target.value)
                                      }
                                      className="text-xs font-medium rounded-lg border border-gray-300 bg-white text-gray-800 px-2.5 py-1 focus:border-[#7a5235] outline-none shadow-xs cursor-pointer hover:border-[#7a5235] transition disabled:opacity-50"
                                    >
                                      <option value="" disabled>Change stage...</option>
                                      {ALL_ORDER_STATUSES.map((st) => (
                                        <option key={st} value={st}>
                                          → {st}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </td>

                                {/* Action */}
                                <td className="px-5 py-4 whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedOrderDetails(ord);
                                      setEditingDeliveryDate(
                                        ord.expected_delivery_date
                                          ? ord.expected_delivery_date.split("T")[0]
                                          : ""
                                      );
                                    }}
                                    className="rounded-lg bg-[#3d281c] text-white px-3.5 py-2 text-xs font-medium hover:bg-[#5a3927] transition flex items-center gap-1.5 shadow-xs"
                                  >
                                    <span>🔍</span>
                                    <span>Track & Details</span>
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Card View */}
                    <div className="lg:hidden p-3 space-y-3.5 bg-[#faf7f2]/50 text-left">
                      {filtered.map((ord) => {
                        const req = ord.custom_requests;
                        const quote = ord.quotations;

                        return (
                          <div
                            key={ord.id}
                            className="bg-white rounded-2xl p-4 border border-[#e7dccd] shadow-2xs space-y-3"
                          >
                            {/* Top Header: Order Number + Amount */}
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <span className="font-mono font-bold text-sm text-[#7a5235]">
                                  {ord.order_number}
                                </span>
                                <span className="text-[11px] text-gray-500 block">
                                  {formatOrderDate(ord.created_at)}
                                </span>
                              </div>
                              <div className="text-right">
                                <span className="font-serif font-bold text-[#3d281c] text-base block">
                                  ₹{Number(ord.amount).toLocaleString("en-IN")}
                                </span>
                                <span className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded font-semibold border border-emerald-200">
                                  Confirmed Order
                                </span>
                              </div>
                            </div>

                            {/* Status & Quick Stage Dropdown */}
                            <div className="bg-[#faf7f2] p-3 rounded-xl border border-[#ded5c8] space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-xs text-gray-500 font-medium">Status:</span>
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getOrderStatusBadgeClasses(
                                    ord.status
                                  )}`}
                                >
                                  <span
                                    className={`h-2 w-2 rounded-full ${getOrderStatusDot(
                                      ord.status
                                    )}`}
                                  />
                                  <span>{ord.status}</span>
                                </span>
                              </div>

                              <div>
                                <label className="text-[11px] text-gray-500 block mb-1">
                                  Update Stage (syncs live to customer):
                                </label>
                                <select
                                  value={ord.status}
                                  disabled={updatingOrderId === ord.id}
                                  onChange={(e) =>
                                    handleUpdateOrderStatus(ord.id, e.target.value)
                                  }
                                  className="w-full text-xs font-medium rounded-lg border border-gray-300 bg-white text-gray-800 px-3 py-2 focus:border-[#7a5235] outline-none shadow-2xs"
                                >
                                  <option value="" disabled>Change stage...</option>
                                  {ALL_ORDER_STATUSES.map((st) => (
                                    <option key={st} value={st}>
                                      → {st}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            {/* Customer, Item & Delivery Details */}
                            <div className="space-y-1.5 text-xs">
                              <div className="flex justify-between items-baseline">
                                <span className="text-gray-500 font-medium">Customer:</span>
                                <span className="font-semibold text-gray-900">
                                  {(ord as any).customer_name || req?.full_name || "Customer"}
                                </span>
                              </div>

                              {((ord as any).customer_mobile || req?.mobile) && (
                                <div className="flex justify-between items-center">
                                  <span className="text-gray-500 font-medium">Phone:</span>
                                  <a
                                    href={`tel:${(ord as any).customer_mobile || req?.mobile}`}
                                    className="inline-flex items-center gap-1 text-xs text-[#7a5235] font-semibold bg-[#faf7f2] px-2 py-0.5 rounded border border-[#ded5c8]"
                                  >
                                    <span>📞</span>
                                    <span>{(ord as any).customer_mobile || req?.mobile}</span>
                                  </a>
                                </div>
                              )}

                              <div className="flex justify-between items-baseline">
                                <span className="text-gray-500 font-medium">Item:</span>
                                <span className="font-semibold text-[#3d281c] truncate max-w-[200px]">
                                  {(ord as any).product_name || req?.catalogue_design_name || req?.furniture_type || "Custom Furniture"}
                                </span>
                              </div>

                              {(ord.delivery_address || req?.delivery_location) && (
                                <div className="flex justify-between items-baseline">
                                  <span className="text-gray-500 font-medium">Delivery:</span>
                                  <span className="text-gray-700 truncate max-w-[190px]" title={ord.delivery_address || req?.delivery_location || ""}>
                                    📍 {ord.delivery_address || req?.delivery_location}
                                  </span>
                                </div>
                              )}

                              <div className="flex justify-between items-baseline">
                                <span className="text-gray-500 font-medium">Target Delivery:</span>
                                <span className="text-gray-700 font-medium">
                                  📅 {formatOrderDate(ord.expected_delivery_date)}
                                </span>
                              </div>

                              {quote?.drawing_url && (
                                <div className="pt-1">
                                  <a
                                    href={quote.drawing_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-xs text-[#7a5235] bg-[#f5efe6] px-2.5 py-1 rounded-lg font-semibold border border-[#e7dccd]"
                                  >
                                    <span>📐</span>
                                    <span>View CAD Drawing</span>
                                  </a>
                                </div>
                              )}
                            </div>

                            {/* Card Action */}
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedOrderDetails(ord);
                                setEditingDeliveryDate(
                                  ord.expected_delivery_date
                                    ? ord.expected_delivery_date.split("T")[0]
                                    : ""
                                );
                              }}
                              className="w-full rounded-xl bg-[#3d281c] text-white py-2.5 text-xs font-semibold hover:bg-[#5a3927] transition flex items-center justify-center gap-2 shadow-xs"
                            >
                              <span>🔍</span>
                              <span>Track & Full Order Details</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        ) : activeTab === "users" ? (
          /* User Management Tab Content */
          <div className="space-y-8">
            {/* Header & Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-3xl font-serif font-semibold text-[#3d281c]">
                  User Management & Roles
                </h2>
                <p className="text-gray-600 mt-1 text-sm">
                  View registered users, inspect customer activity and orders, promote or demote administrators, and manage accounts.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => loadUsers()}
                  disabled={usersLoading}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#ded5c8] bg-white px-4 py-2.5 text-xs font-semibold text-gray-700 hover:bg-[#faf7f2] transition shadow-2xs"
                >
                  <span className={usersLoading ? "animate-spin" : ""}>🔄</span>
                  <span>Refresh</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCreateUserForm({
                      full_name: "",
                      email: "",
                      mobile: "",
                      password: "",
                      is_admin: false,
                    });
                    setCreateUserError("");
                    setShowCreateUserModal(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#3d281c] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#5a3927] transition shadow-xs"
                >
                  <span>👤</span>
                  <span>+ Create User</span>
                </button>

              </div>
            </div>

            {/* Metrics Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl p-5 shadow-xs border border-[#e7dccd]">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Total Users
                  </p>
                  <span className="text-lg">👥</span>
                </div>
                <p className="text-3xl font-serif font-bold text-[#3d281c] mt-2">
                  {usersList.length}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Registered accounts
                </p>
              </div>

              <div className="bg-white rounded-2xl p-5 shadow-xs border border-[#e7dccd]">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Administrators
                  </p>
                  <span className="text-lg">👑</span>
                </div>
                <p className="text-3xl font-serif font-bold text-amber-700 mt-2">
                  {usersList.filter((u) => u.is_admin).length}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Full dashboard access
                </p>
              </div>

              <div className="bg-white rounded-2xl p-5 shadow-xs border border-[#e7dccd]">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Customers
                  </p>
                  <span className="text-lg">👤</span>
                </div>
                <p className="text-3xl font-serif font-bold text-slate-700 mt-2">
                  {usersList.filter((u) => !u.is_admin).length}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Standard customer profiles
                </p>
              </div>

              <div className="bg-white rounded-2xl p-5 shadow-xs border border-[#e7dccd]">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Active Buyers
                  </p>
                  <span className="text-lg">📦</span>
                </div>
                <p className="text-3xl font-serif font-bold text-emerald-700 mt-2">
                  {usersList.filter((u) => u.total_orders > 0 || u.total_requests > 0).length}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Have requests or orders
                </p>
              </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-xs border border-[#e7dccd] space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                {/* Search */}
                <div className="relative flex-1">
                  <span className="absolute inset-y-0 left-3 flex items-center text-gray-400 text-sm">
                    🔍
                  </span>
                  <input
                    type="text"
                    value={userSearchQuery}
                    onChange={(e) => setUserSearchQuery(e.target.value)}
                    placeholder="Search users by name, email, phone, or ID..."
                    className="w-full pl-9 pr-9 py-2 rounded-xl border border-gray-200 bg-[#faf7f2] text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#7a5235] focus:bg-white transition"
                  />
                  {userSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setUserSearchQuery("")}
                      className="absolute inset-y-0 right-3 flex items-center text-xs text-gray-400 hover:text-gray-600"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Role Filter Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
                  <button
                    type="button"
                    onClick={() => setUserRoleFilter("All")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition shrink-0 ${userRoleFilter === "All"
                      ? "bg-[#3d281c] text-white shadow-2xs"
                      : "bg-[#faf7f2] text-gray-600 hover:bg-gray-100 border border-gray-200"
                      }`}
                  >
                    All ({usersList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setUserRoleFilter("Admin")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition shrink-0 flex items-center gap-1 ${userRoleFilter === "Admin"
                      ? "bg-amber-700 text-white shadow-2xs"
                      : "bg-[#faf7f2] text-gray-600 hover:bg-gray-100 border border-gray-200"
                      }`}
                  >
                    <span>👑 Admins</span>
                    <span>({usersList.filter((u) => u.is_admin).length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setUserRoleFilter("Customer")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition shrink-0 flex items-center gap-1 ${userRoleFilter === "Customer"
                      ? "bg-slate-700 text-white shadow-2xs"
                      : "bg-[#faf7f2] text-gray-600 hover:bg-gray-100 border border-gray-200"
                      }`}
                  >
                    <span>👤 Customers</span>
                    <span>({usersList.filter((u) => !u.is_admin).length})</span>
                  </button>
                </div>
              </div>

              {/* Users List Table (Desktop) */}
              {(() => {
                const filteredUsers = usersList.filter((u) => {
                  const q = userSearchQuery.trim().toLowerCase();
                  const matchesSearch =
                    !q ||
                    u.full_name.toLowerCase().includes(q) ||
                    u.email.toLowerCase().includes(q) ||
                    u.mobile.toLowerCase().includes(q) ||
                    u.id.toLowerCase().includes(q);

                  if (!matchesSearch) return false;
                  if (userRoleFilter === "Admin") return u.is_admin;
                  if (userRoleFilter === "Customer") return !u.is_admin;
                  return true;
                });

                if (usersLoading && usersList.length === 0) {
                  return (
                    <div className="py-16 text-center">
                      <div className="inline-block animate-spin text-3xl mb-3">⏳</div>
                      <p className="text-sm font-medium text-gray-600">Loading user accounts...</p>
                    </div>
                  );
                }

                if (filteredUsers.length === 0) {
                  return (
                    <div className="py-12 text-center bg-[#faf7f2] rounded-xl border border-dashed border-[#ded5c8]">
                      <span className="text-3xl block mb-2">🔍</span>
                      <p className="text-sm font-semibold text-gray-700">No users found</p>
                      <p className="text-xs text-gray-500 mt-1">
                        Try adjusting your search query or role filter.
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="space-y-4">
                    {/* Desktop Table View */}
                    <div className="hidden md:block overflow-x-auto rounded-xl border border-[#e7dccd]">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-[#faf7f2] border-b border-[#e7dccd] text-xs font-medium text-gray-600 uppercase tracking-wider">
                          <tr>
                            <th className="px-5 py-3.5">User</th>
                            <th className="px-5 py-3.5">Contact</th>
                            <th className="px-5 py-3.5">Role</th>
                            <th className="px-5 py-3.5">Activity</th>
                            <th className="px-5 py-3.5">Registered</th>
                            <th className="px-5 py-3.5 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#f0e8dc] bg-white">
                          {filteredUsers.map((user) => {
                            const isSelf = user.id === currentUserId;
                            const initials = (user.full_name || user.email || "U")
                              .split(" ")
                              .map((n) => n[0])
                              .slice(0, 2)
                              .join("")
                              .toUpperCase();

                            return (
                              <tr
                                key={user.id}
                                className="hover:bg-[#faf7f2]/60 transition"
                              >
                                {/* User Info */}
                                <td className="px-5 py-4">
                                  <div className="flex items-center gap-3">
                                    <div
                                      className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${user.is_admin
                                        ? "bg-amber-100 text-amber-900 border border-amber-300"
                                        : "bg-[#f5efe6] text-[#7a5235] border border-[#e7dccd]"
                                        }`}
                                    >
                                      {initials}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <span className="font-semibold text-gray-900 truncate">
                                          {user.full_name}
                                        </span>
                                        {isSelf && (
                                          <span className="text-[10px] font-bold uppercase tracking-wider bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">
                                            You
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-1.5 text-xs text-gray-500 mt-0.5">
                                        <span className="truncate">{user.email}</span>
                                        {user.email && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              navigator.clipboard.writeText(user.email);
                                              showToast({
                                                type: "success",
                                                text: "Email copied to clipboard!",
                                              });
                                            }}
                                            className="text-[11px] text-gray-400 hover:text-gray-700"
                                            title="Copy Email"
                                          >
                                            📋
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </td>

                                {/* Contact */}
                                <td className="px-5 py-4 text-xs text-gray-700">
                                  {user.mobile && user.mobile !== "-" ? (
                                    <div className="flex items-center gap-1">
                                      <span>📞</span>
                                      <span>{user.mobile}</span>
                                    </div>
                                  ) : (
                                    <span className="text-gray-400">Not provided</span>
                                  )}
                                </td>

                                {/* Role Badge */}
                                <td className="px-5 py-4">
                                  {user.is_admin ? (
                                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full shadow-2xs">
                                      <span>👑</span>
                                      <span>Administrator</span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-full">
                                      <span>👤</span>
                                      <span>Customer</span>
                                    </span>
                                  )}
                                </td>

                                {/* Activity Badges */}
                                <td className="px-5 py-4">
                                  <div className="flex items-center gap-2 text-xs">
                                    <span
                                      className={`px-2 py-0.5 rounded font-medium ${user.total_requests > 0
                                        ? "bg-[#f5efe6] text-[#7a5235] font-semibold"
                                        : "bg-gray-100 text-gray-500"
                                        }`}
                                      title={`${user.total_requests} custom requests submitted`}
                                    >
                                      📋 {user.total_requests} {user.total_requests === 1 ? "req" : "reqs"}
                                    </span>
                                    <span
                                      className={`px-2 py-0.5 rounded font-medium ${user.total_orders > 0
                                        ? "bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200"
                                        : "bg-gray-100 text-gray-500"
                                        }`}
                                      title={`${user.total_orders} orders placed`}
                                    >
                                      📦 {user.total_orders} {user.total_orders === 1 ? "order" : "orders"}
                                    </span>
                                  </div>
                                </td>

                                {/* Registration Date */}
                                <td className="px-5 py-4 text-xs text-gray-500 whitespace-nowrap">
                                  {user.created_at
                                    ? new Date(user.created_at).toLocaleDateString("en-IN", {
                                      day: "numeric",
                                      month: "short",
                                      year: "numeric",
                                    })
                                    : "-"}
                                </td>

                                {/* Actions */}
                                <td className="px-5 py-4 text-right">
                                  <div className="inline-flex items-center gap-1.5 justify-end">
                                    {/* View Activity / Profile */}
                                    <button
                                      type="button"
                                      onClick={() => setSelectedUserDetails(user)}
                                      className="rounded-lg bg-white border border-[#ded5c8] px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-[#faf7f2] transition"
                                      title="View user requests, orders & profile"
                                    >
                                      <span>👁️ Details</span>
                                    </button>

                                    {/* Edit User Details */}
                                    <button
                                      type="button"
                                      onClick={() => handleOpenEditModal(user)}
                                      className="rounded-lg bg-white border border-[#ded5c8] px-2.5 py-1.5 text-xs font-semibold text-[#7a5235] hover:bg-[#faf7f2] transition"
                                      title="Edit user details"
                                    >
                                      <span>✏️ Edit</span>
                                    </button>

                                    {/* Role Toggle */}
                                    <button
                                      type="button"
                                      onClick={() => handleToggleAdminRole(user)}
                                      className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${user.is_admin
                                        ? "bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200"
                                        : "bg-[#3d281c] text-white hover:bg-[#5a3927]"
                                        }`}
                                      title={user.is_admin ? "Demote to customer" : "Promote to administrator"}
                                    >
                                      {user.is_admin ? "Demote" : "👑 Make Admin"}
                                    </button>

                                    {/* Delete User */}
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteUser(user)}
                                      disabled={isSelf}
                                      className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition ${isSelf
                                        ? "opacity-30 cursor-not-allowed text-gray-400"
                                        : "text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200"
                                        }`}
                                      title={isSelf ? "You cannot delete your own account" : "Delete user account"}
                                    >
                                      🗑️
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Card View */}
                    <div className="md:hidden space-y-3">
                      {filteredUsers.map((user) => {
                        const isSelf = user.id === currentUserId;
                        const initials = (user.full_name || user.email || "U")
                          .split(" ")
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join("")
                          .toUpperCase();

                        return (
                          <div
                            key={user.id}
                            className="bg-white rounded-xl p-4 border border-[#e7dccd] shadow-2xs space-y-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <div
                                  className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${user.is_admin
                                    ? "bg-amber-100 text-amber-900 border border-amber-300"
                                    : "bg-[#f5efe6] text-[#7a5235] border border-[#e7dccd]"
                                    }`}
                                >
                                  {initials}
                                </div>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <h4 className="font-semibold text-gray-900 text-sm">
                                      {user.full_name}
                                    </h4>
                                    {isSelf && (
                                      <span className="text-[9px] font-bold uppercase tracking-wider bg-blue-100 text-blue-700 px-1 py-0.5 rounded">
                                        You
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-gray-500 break-all">{user.email}</p>
                                </div>
                              </div>

                              {user.is_admin ? (
                                <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full shrink-0">
                                  👑 Admin
                                </span>
                              ) : (
                                <span className="text-[11px] font-medium text-slate-700 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-full shrink-0">
                                  👤 Customer
                                </span>
                              )}
                            </div>

                            <div className="flex items-center justify-between text-xs text-gray-600 pt-2 border-t border-gray-100">
                              <div>
                                <span>📞 {user.mobile && user.mobile !== "-" ? user.mobile : "No phone"}</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className="bg-[#f5efe6] text-[#7a5235] px-2 py-0.5 rounded font-semibold text-[11px]">
                                  {user.total_requests} reqs
                                </span>
                                <span className="bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded font-semibold text-[11px]">
                                  {user.total_orders} orders
                                </span>
                              </div>
                            </div>

                            {/* Mobile Actions */}
                            <div className="grid grid-cols-4 gap-1.5 pt-1">
                              <button
                                type="button"
                                onClick={() => setSelectedUserDetails(user)}
                                className="py-2 text-center rounded-lg bg-[#faf7f2] border border-[#ded5c8] text-xs font-semibold text-gray-700 hover:bg-[#f0e8dc] transition"
                              >
                                👁️ View
                              </button>

                              <button
                                type="button"
                                onClick={() => handleOpenEditModal(user)}
                                className="py-2 text-center rounded-lg bg-white border border-[#ded5c8] text-xs font-semibold text-[#7a5235] hover:bg-[#faf7f2] transition"
                              >
                                ✏️ Edit
                              </button>

                              <button
                                type="button"
                                onClick={() => handleToggleAdminRole(user)}
                                className={`py-2 text-center rounded-lg text-xs font-semibold transition ${user.is_admin
                                  ? "bg-amber-50 text-amber-800 border border-amber-200"
                                  : "bg-[#3d281c] text-white"
                                  }`}
                              >
                                {user.is_admin ? "Demote" : "👑 Admin"}
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDeleteUser(user)}
                                disabled={isSelf}
                                className={`py-2 text-center rounded-lg text-xs font-semibold transition ${isSelf
                                  ? "opacity-30 cursor-not-allowed bg-gray-100 text-gray-400"
                                  : "bg-rose-50 text-rose-700 border border-rose-200"
                                  }`}
                              >
                                🗑️ Del
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        ) : activeTab === "about" ? (
          <AdminAboutEditor />
        ) : (
          /* Customer Requests Tab Content */
          <>
            <div className="mb-8">
              <h2 className="text-3xl font-serif font-semibold text-[#3d281c]">
                Customer Requests
              </h2>

              <p className="text-gray-600 mt-1">
                Custom furniture requests received from customers.
              </p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-5 mb-6 sm:mb-8">
              <div className="bg-white rounded-xl p-3 sm:p-6 shadow-sm border border-[#e7dccd]">
                <p className="text-[11px] sm:text-sm text-gray-500 font-medium">
                  Total Requests
                </p>

                <p className="text-xl sm:text-3xl font-semibold text-[#3d281c] mt-1 sm:mt-2">
                  {requests.length}
                </p>
              </div>

              <div className="bg-white rounded-xl p-3 sm:p-6 shadow-sm border border-[#e7dccd]">
                <p className="text-[11px] sm:text-sm text-amber-700 font-medium">
                  New
                </p>

                <p className="text-xl sm:text-3xl font-semibold text-amber-800 mt-1 sm:mt-2">
                  {newRequests}
                </p>
              </div>

              <div className="bg-white rounded-xl p-3 sm:p-6 shadow-sm border border-[#e7dccd]">
                <p className="text-[11px] sm:text-sm text-emerald-700 font-medium">
                  In Progress
                </p>

                <p className="text-xl sm:text-3xl font-semibold text-emerald-800 mt-1 sm:mt-2">
                  {inProgressRequests}
                </p>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="mb-6 rounded-lg bg-red-50 border border-red-200 text-red-700 p-4">
                <div className="flex items-center justify-between gap-4">
                  <span>{error}</span>

                  <button
                    onClick={loadRequests}
                    className="shrink-0 rounded-lg border border-red-300 px-3 py-1.5 text-sm hover:bg-red-100"
                  >
                    Retry
                  </button>
                </div>
              </div>
            )}

            {/* Requests */}
            <div className="bg-white rounded-xl shadow-sm border border-[#e7dccd] overflow-hidden">
              <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-gray-200 flex items-center justify-between">
                <h3 className="text-base sm:text-xl font-semibold text-[#3d281c]">
                  Custom Furniture Requests
                </h3>

                <button
                  onClick={loadRequests}
                  disabled={loading}
                  className="text-xs sm:text-sm px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg border border-[#7a5235] text-[#7a5235] hover:bg-[#f5efe6] disabled:opacity-50"
                >
                  {loading ? "Refreshing..." : "Refresh"}
                </button>
              </div>

              {loading ? (
                <div className="p-10 text-center text-gray-500">
                  Loading requests...
                </div>
              ) : requests.length === 0 ? (
                <div className="p-10 text-center text-gray-500">
                  No customer requests found.
                </div>
              ) : (
                <>
                  {/* Desktop Table View */}
                  <div className="hidden lg:block overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-[#faf7f2]">
                        <tr>
                          <th className="text-left px-6 py-4">Request ID</th>
                          <th className="text-left px-6 py-4">Customer</th>
                          <th className="text-left px-6 py-4">Furniture</th>
                          <th className="text-left px-6 py-4">Material</th>
                          <th className="text-left px-6 py-4">Location</th>
                          <th className="text-left px-6 py-4">Status</th>
                          <th className="text-left px-6 py-4">Date</th>
                          <th className="text-left px-6 py-4">Action</th>
                        </tr>
                      </thead>

                      <tbody>
                        {requests.map((request) => {
                          const quotation = quotations[request.id];
                          const canCreateQuotation =
                            !quotation ||
                            quotation.status === "Rejected" ||
                            quotation.status === "Expired";

                          return (
                            <tr
                              key={request.id}
                              className="border-t border-gray-100 hover:bg-[#faf7f2]"
                            >
                              <td className="px-6 py-4 font-medium text-[#7a5235]">
                                {request.request_id}
                              </td>

                              <td className="px-6 py-4">
                                <div className="font-medium text-gray-900">
                                  {request.full_name}
                                </div>
                                <div className="text-gray-500">{request.mobile}</div>
                                {request.email && (
                                  <div className="text-gray-400 text-xs">{request.email}</div>
                                )}
                              </td>

                              <td className="px-6 py-4">
                                <div className="font-medium text-gray-900">
                                  {request.furniture_type}
                                </div>
                                {(request.length || request.width || request.height) && (
                                  <div className="text-xs text-[#7a5235] font-mono mt-0.5">
                                    📐 {[
                                      request.length ? `L:${request.length}` : null,
                                      request.width ? `W:${request.width}` : null,
                                      request.height ? `H:${request.height}` : null,
                                    ].filter(Boolean).join(" × ")}
                                  </div>
                                )}
                              </td>

                              <td className="px-6 py-4">
                                {request.preferred_material || "-"}
                              </td>

                              <td className="px-6 py-4">
                                {request.delivery_location || "-"}
                              </td>

                              <td className="px-6 py-4">
                                <div className="flex flex-col gap-1.5 items-start">
                                  <span
                                    className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${getStatusClasses(
                                      request.status
                                    )}`}
                                  >
                                    {request.status}
                                  </span>
                                  {(() => {
                                    const relatedOrder = ordersList.find(
                                      (o) => o.request_id === request.id
                                    );
                                    if (!relatedOrder) return null;
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveTab("orders");
                                          setSelectedOrderDetails(relatedOrder);
                                          setEditingDeliveryDate(
                                            relatedOrder.expected_delivery_date
                                              ? relatedOrder.expected_delivery_date.split("T")[0]
                                              : ""
                                          );
                                        }}
                                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded-full transition shadow-2xs"
                                        title="View order tracking in Orders tab"
                                      >
                                        📦 Order: {relatedOrder.status} →
                                      </button>
                                    );
                                  })()}
                                </div>
                              </td>

                              <td className="px-6 py-4 whitespace-nowrap">
                                {new Date(request.created_at).toLocaleDateString("en-IN")}
                              </td>

                              <td className="px-6 py-4">
                                <div className="flex items-center gap-2">
                                  {canCreateQuotation ? (
                                    <button
                                      onClick={() => openCreateQuotation(request)}
                                      className="whitespace-nowrap rounded-lg bg-[#5a3927] text-white px-3 py-1.5 text-xs font-medium hover:bg-[#432a1e] transition"
                                    >
                                      {quotation ? "New Quotation" : "Create Quotation"}
                                    </button>
                                  ) : (
                                    <button
                                      onClick={() => openViewQuotation(request, quotation)}
                                      className="whitespace-nowrap rounded-lg border border-[#7a5235] text-[#7a5235] px-3 py-1.5 text-xs font-medium hover:bg-[#f5efe6] transition"
                                    >
                                      View Quotation
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRequest(request)}
                                    className="whitespace-nowrap rounded-lg text-xs font-medium text-red-600 hover:text-red-800 hover:bg-red-50 px-2.5 py-1.5 transition border border-red-200"
                                    title={`Delete request ${request.request_id}`}
                                  >
                                    Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Card View */}
                  <div className="lg:hidden p-3 space-y-3 bg-[#faf7f2]/50">
                    {requests.map((request) => {
                      const quotation = quotations[request.id];
                      const canCreateQuotation =
                        !quotation ||
                        quotation.status === "Rejected" ||
                        quotation.status === "Expired";
                      const relatedOrder = ordersList.find(
                        (o) => o.request_id === request.id
                      );

                      return (
                        <div
                          key={request.id}
                          className="bg-white rounded-2xl p-4 border border-[#e7dccd] shadow-2xs space-y-3 text-left"
                        >
                          {/* Top Header */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-xs text-[#7a5235] bg-[#f5efe6] px-2 py-0.5 rounded-md border border-[#e7dccd]">
                                {request.request_id}
                              </span>
                              <span className="text-[11px] text-gray-400">
                                {new Date(request.created_at).toLocaleDateString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                })}
                              </span>
                            </div>
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getStatusClasses(
                                request.status
                              )}`}
                            >
                              {request.status}
                            </span>
                          </div>

                          {/* Customer Info */}
                          <div className="pt-1 border-t border-gray-100">
                            <p className="font-semibold text-gray-900 text-sm">
                              {request.full_name}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 mt-1.5">
                              {request.mobile && (
                                <a
                                  href={`tel:${request.mobile}`}
                                  className="inline-flex items-center gap-1 text-xs text-[#7a5235] font-semibold bg-[#faf7f2] px-2.5 py-1 rounded-lg border border-[#ded5c8]"
                                >
                                  <span>📞</span>
                                  <span>{request.mobile}</span>
                                </a>
                              )}
                              {request.email && (
                                <a
                                  href={`mailto:${request.email}`}
                                  className="inline-flex items-center gap-1 text-[11px] text-gray-600 max-w-[170px] truncate bg-[#faf7f2] px-2 py-1 rounded-lg border border-[#ded5c8]"
                                  title={request.email}
                                >
                                  <span>✉️</span>
                                  <span className="truncate">{request.email}</span>
                                </a>
                              )}
                            </div>
                          </div>

                          {/* Design & Specifications */}
                          <div className="bg-[#faf7f2] rounded-xl p-3 border border-[#ded5c8] space-y-1.5 text-xs">
                            <div className="flex justify-between items-baseline">
                              <span className="text-gray-500 font-medium">Item:</span>
                              <span className="font-semibold text-[#3d281c]">{request.furniture_type}</span>
                            </div>
                            {(request.length || request.width || request.height) && (
                              <div className="flex justify-between items-baseline">
                                <span className="text-gray-500 font-medium">Dimensions:</span>
                                <span className="font-mono text-[#7a5235] font-semibold">
                                  {[
                                    request.length ? `L:${request.length}` : null,
                                    request.width ? `W:${request.width}` : null,
                                    request.height ? `H:${request.height}` : null,
                                  ].filter(Boolean).join(" × ")}
                                </span>
                              </div>
                            )}
                            <div className="flex justify-between items-baseline">
                              <span className="text-gray-500 font-medium">Material:</span>
                              <span className="text-gray-700">{request.preferred_material || "Not specified"}</span>
                            </div>
                            <div className="flex justify-between items-baseline">
                              <span className="text-gray-500 font-medium">Location:</span>
                              <span className="text-gray-700 truncate max-w-[180px]">{request.delivery_location || "Not specified"}</span>
                            </div>
                            {request.requirement && (
                              <div className="pt-1 border-t border-[#e7dccd]/70 text-[11px] text-gray-600 italic">
                                &ldquo;{request.requirement.slice(0, 90)}{request.requirement.length > 90 ? "..." : ""}&rdquo;
                              </div>
                            )}
                          </div>

                          {/* Related Order pill if any */}
                          {relatedOrder && (
                            <div>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveTab("orders");
                                  setSelectedOrderDetails(relatedOrder);
                                  setEditingDeliveryDate(
                                    relatedOrder.expected_delivery_date
                                      ? relatedOrder.expected_delivery_date.split("T")[0]
                                      : ""
                                  );
                                }}
                                className="w-full inline-flex items-center justify-between text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-xl transition"
                              >
                                <span>📦 Order: {relatedOrder.order_number}</span>
                                <span>{relatedOrder.status} →</span>
                              </button>
                            </div>
                          )}

                          {/* Card Action Buttons */}
                          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-gray-100">
                            {canCreateQuotation ? (
                              <button
                                onClick={() => openCreateQuotation(request)}
                                className="w-full rounded-xl bg-[#5a3927] text-white py-2 text-xs font-semibold hover:bg-[#432a1e] transition shadow-xs text-center"
                              >
                                {quotation ? "+ New Quote" : "+ Create Quote"}
                              </button>
                            ) : (
                              <button
                                onClick={() => openViewQuotation(request, quotation)}
                                className="w-full rounded-xl border border-[#7a5235] text-[#7a5235] py-2 text-xs font-semibold hover:bg-[#f5efe6] transition text-center"
                              >
                                👁️ View Quote
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleDeleteRequest(request)}
                              className="w-full rounded-xl text-xs font-semibold text-red-600 hover:text-red-800 hover:bg-red-50 py-2 transition border border-red-200 text-center"
                            >
                              🗑️ Delete
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </section>

      {/* Quotation Modal */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:px-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl max-h-[92vh] overflow-y-auto">

            {/* Modal Header */}
            <div className="border-b border-gray-200 px-4 sm:px-6 py-4 sm:py-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-xl sm:text-2xl font-serif font-semibold text-[#3d281c]">
                    {quotationMode === "view"
                      ? "Quotation Details"
                      : selectedQuotation
                        ? "Create New Quotation"
                        : "Create Quotation"}
                  </h3>

                  <p className="text-xs sm:text-sm text-gray-500 mt-1">
                    Request: {selectedRequest.request_id}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDeleteRequest(selectedRequest)}
                    disabled={quotationLoading}
                    className="text-xs text-red-600 hover:text-red-800 hover:bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5 font-medium transition disabled:opacity-50 flex items-center gap-1"
                    title="Delete this custom request"
                  >
                    <span>🗑️</span>
                    <span className="hidden sm:inline">Delete</span>
                  </button>
                  <button
                    onClick={closeQuotation}
                    disabled={quotationLoading}
                    className="text-gray-400 hover:text-gray-700 text-xl disabled:opacity-50 p-1"
                    aria-label="Close quotation modal"
                  >
                    ✕
                  </button>
                </div>
              </div>
            </div>

            {/* View Existing Quotation */}
            {quotationMode === "view" && selectedQuotation ? (
              <div className="px-4 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-5">

                {/* Customer */}
                <div className="rounded-lg bg-[#faf7f2] p-4">
                  <p className="text-xs text-gray-500">
                    Customer
                  </p>

                  <p className="font-medium text-gray-900 mt-1">
                    {selectedRequest.full_name}
                  </p>

                  <p className="text-sm text-gray-500">
                    {selectedRequest.furniture_type}
                    {selectedRequest.room_usage && ` • ${selectedRequest.room_usage}`}
                  </p>

                  {(selectedRequest.length || selectedRequest.width || selectedRequest.height) && (
                    <div className="mt-2 flex items-center gap-2 text-xs">
                      <span className="font-semibold text-[#7a5235]">📐 Dimensions:</span>
                      <span className="rounded bg-white px-2 py-0.5 border border-gray-200 font-mono text-gray-800 font-medium">
                        {[
                          selectedRequest.length ? `L: ${selectedRequest.length}` : null,
                          selectedRequest.width ? `W: ${selectedRequest.width}` : null,
                          selectedRequest.height ? `H: ${selectedRequest.height}` : null,
                        ]
                          .filter(Boolean)
                          .join(" × ")}
                      </span>
                    </div>
                  )}

                  {selectedRequest.preferred_material && (
                    <p className="text-sm text-gray-500 mt-1">
                      Material:{" "}
                      {selectedRequest.preferred_material}
                    </p>
                  )}
                  {selectedRequest.catalogue_design_name && (
                    <div className="mt-5 rounded-xl border border-[#e7dccd] bg-[#faf7f2] p-4">
                      <h3 className="font-semibold text-[#3d281c]">
                        Selected Furniture Design
                      </h3>

                      {selectedRequest.catalogue_design_image_url && (
                        <a
                          href={selectedRequest.catalogue_design_image_url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <img
                            src={selectedRequest.catalogue_design_image_url}
                            alt={selectedRequest.catalogue_design_name}
                            className="mt-3 w-full max-h-[420px] object-contain rounded-lg border border-gray-200 bg-white"
                          />
                        </a>
                      )}

                      <p className="mt-3 font-medium text-[#3d281c]">
                        {selectedRequest.catalogue_design_name}
                      </p>

                      {selectedRequest.catalogue_design_id && (
                        <p className="mt-1 text-sm text-gray-500">
                          Design ID: {selectedRequest.catalogue_design_id}
                        </p>
                      )}
                    </div>
                  )}
                  {selectedRequest.reference_image_url && (
                    <div className="mt-4">
                      <img src={selectedRequest.reference_image_url} alt="Customer reference" className="w-full max-h-[420px] object-contain rounded-lg border border-gray-200 bg-white" />
                      <a href={selectedRequest.reference_image_url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex text-sm font-medium text-[#7a5235] hover:underline">
                        Open Full Reference Image ↗
                      </a>
                    </div>
                  )}
                </div>

                {/* Quotation Number */}
                <div className="rounded-lg border border-[#e7dccd] p-4">
                  <p className="text-xs text-gray-500">
                    Quotation Number
                  </p>

                  <p className="text-lg font-semibold text-[#7a5235] mt-1">
                    {selectedQuotation.quotation_number}
                  </p>
                </div>

                {/* Amount */}
                <div>
                  <p className="text-sm text-gray-500">
                    Quotation Amount
                  </p>

                  <p className="text-2xl font-semibold text-[#3d281c] mt-1">
                    ₹
                    {Number(
                      selectedQuotation.amount
                    ).toLocaleString("en-IN")}
                  </p>
                </div>

                {/* Description */}
                <div>
                  <p className="text-sm text-gray-500">
                    Description
                  </p>

                  <div className="mt-1 rounded-lg bg-gray-50 border border-gray-200 p-4 text-sm text-gray-700 whitespace-pre-wrap">
                    {selectedQuotation.description || "-"}
                  </div>
                </div>

                {/* Drawing */}
                <div className="rounded-lg border border-[#e7dccd] p-4">
                  <p className="text-sm font-medium text-gray-700">Drawing</p>

                  {selectedQuotation.drawing_url ? (
                    <div className="mt-3 space-y-2">
                      {selectedQuotation.drawing_name && (
                        <p className="text-sm text-gray-600">
                          {selectedQuotation.drawing_name}
                        </p>
                      )}
                      <a
                        href={selectedQuotation.drawing_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex rounded-lg bg-[#5a3927] px-4 py-2 text-sm font-medium text-white hover:bg-[#432a1e]"
                      >
                        Open Drawing ↗
                      </a>
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-gray-500">No drawing attached.</p>
                  )}
                </div>

                {/* Validity + Status */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-lg bg-[#faf7f2] p-4">
                    <p className="text-xs text-gray-500">
                      Validity
                    </p>

                    <p className="font-medium text-gray-900 mt-1">
                      {selectedQuotation.validity_days} days
                    </p>
                  </div>

                  <div className="rounded-lg bg-[#faf7f2] p-4">
                    <p className="text-xs text-gray-500">
                      Status
                    </p>

                    <span
                      className={`inline-flex mt-2 rounded-full px-3 py-1 text-xs font-medium ${getQuotationStatusClasses(
                        selectedQuotation.status
                      )}`}
                    >
                      {selectedQuotation.status}
                    </span>
                  </div>
                </div>

                {/* Date */}
                <div>
                  <p className="text-sm text-gray-500">
                    Created On
                  </p>

                  <p className="text-sm text-gray-800 mt-1">
                    {new Date(
                      selectedQuotation.created_at
                    ).toLocaleString("en-IN")}
                  </p>
                </div>

                {quotationMessage && (
                  <div
                    className={`rounded-lg p-3 text-sm ${quotationMessage.type === "success"
                      ? "bg-green-50 border border-green-200 text-green-700"
                      : "bg-red-50 border border-red-200 text-red-700"
                      }`}
                  >
                    {quotationMessage.text}
                  </div>
                )}

                <div className="pt-2">
                  <button
                    onClick={closeQuotation}
                    className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              /* Create Quotation */
              <div className="px-6 py-6 space-y-5">

                {/* Customer */}
                <div className="rounded-lg bg-[#faf7f2] p-4">
                  <p className="text-xs text-gray-500">
                    Customer
                  </p>

                  <p className="font-medium text-gray-900 mt-1">
                    {selectedRequest.full_name}
                  </p>

                  <p className="text-sm text-gray-500">
                    {selectedRequest.furniture_type}
                    {selectedRequest.room_usage && ` • ${selectedRequest.room_usage}`}
                  </p>

                  {(selectedRequest.length || selectedRequest.width || selectedRequest.height) && (
                    <div className="mt-2 flex items-center gap-2 text-xs">
                      <span className="font-semibold text-[#7a5235]">📐 Dimensions:</span>
                      <span className="rounded bg-white px-2 py-0.5 border border-gray-200 font-mono text-gray-800 font-medium">
                        {[
                          selectedRequest.length ? `L: ${selectedRequest.length}` : null,
                          selectedRequest.width ? `W: ${selectedRequest.width}` : null,
                          selectedRequest.height ? `H: ${selectedRequest.height}` : null,
                        ]
                          .filter(Boolean)
                          .join(" × ")}
                      </span>
                    </div>
                  )}

                  {selectedRequest.preferred_material && (
                    <p className="text-sm text-gray-500 mt-1">
                      Material:{" "}
                      {selectedRequest.preferred_material}
                    </p>
                  )}

                  {selectedRequest.requirement && (
                    <p className="text-xs text-gray-600 mt-2 bg-white/70 p-2 rounded border border-gray-200">
                      <span className="font-semibold text-gray-700">Requirement: </span>
                      {selectedRequest.requirement}
                    </p>
                  )}

                  {selectedRequest.reference_image_url && (
                    <a
                      href={selectedRequest.reference_image_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex text-sm font-medium text-[#7a5235] hover:underline"
                    >
                      View Customer Reference Image ↗
                    </a>
                  )}
                </div>

                {/* Amount */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Quotation Amount (₹)
                  </label>

                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={quotationForm.amount}
                    onChange={(e) =>
                      setQuotationForm((current) => ({
                        ...current,
                        amount: e.target.value,
                      }))
                    }
                    placeholder="Enter total quotation amount"
                    disabled={quotationLoading}
                    className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-[#7a5235] focus:ring-1 focus:ring-[#7a5235] disabled:bg-gray-100"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Quotation Description
                  </label>

                  <textarea
                    rows={4}
                    value={quotationForm.description}
                    onChange={(e) =>
                      setQuotationForm((current) => ({
                        ...current,
                        description: e.target.value,
                      }))
                    }
                    placeholder="Enter quotation details..."
                    disabled={quotationLoading}
                    className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none resize-none focus:border-[#7a5235] focus:ring-1 focus:ring-[#7a5235] disabled:bg-gray-100"
                  />
                </div>

                {/* Validity */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Validity (Days)
                  </label>

                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={quotationForm.validity_days}
                    onChange={(e) =>
                      setQuotationForm((current) => ({
                        ...current,
                        validity_days: e.target.value,
                      }))
                    }
                    disabled={quotationLoading}
                    className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-[#7a5235] focus:ring-1 focus:ring-[#7a5235] disabled:bg-gray-100"
                  />
                </div>

                {/* Drawing Name */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Drawing Name
                  </label>
                  <input
                    type="text"
                    value={quotationForm.drawing_name}
                    onChange={(e) =>
                      setQuotationForm((current) => ({
                        ...current,
                        drawing_name: e.target.value,
                      }))
                    }
                    placeholder="e.g. Custom Bed Drawing V1"
                    disabled={quotationLoading}
                    className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-[#7a5235] focus:ring-1 focus:ring-[#7a5235] disabled:bg-gray-100"
                  />
                </div>

                {/* Drawing File */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Drawing File *</label>
                  <input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setQuotationForm((current) => ({ ...current, drawing_file: e.target.files?.[0] || null }))} disabled={quotationLoading} className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-[#7a5235] focus:ring-1 focus:ring-[#7a5235] disabled:bg-gray-100" />
                  <p className="mt-1 text-xs text-gray-500">JPG, PNG, WEBP or PDF. Maximum 15 MB.</p>
                  {quotationForm.drawing_file && <p className="mt-2 text-sm text-gray-600">Selected: {quotationForm.drawing_file.name}</p>}
                </div>

                {/* Message */}
                {quotationMessage && (
                  <div
                    className={`rounded-lg p-3 text-sm ${quotationMessage.type === "success"
                      ? "bg-green-50 border border-green-200 text-green-700"
                      : "bg-red-50 border border-red-200 text-red-700"
                      }`}
                  >
                    {quotationMessage.text}
                  </div>
                )}

                {/* Buttons */}
                <div className="flex gap-3 pt-2">
                  <button
                    onClick={closeQuotation}
                    disabled={quotationLoading}
                    className="flex-1 rounded-lg border border-gray-300 px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    onClick={createQuotation}
                    disabled={quotationLoading}
                    className="flex-1 rounded-lg bg-[#5a3927] text-white px-4 py-3 text-sm font-medium hover:bg-[#432a1e] disabled:opacity-50"
                  >
                    {quotationLoading
                      ? "Creating..."
                      : selectedQuotation
                        ? "Create New Quotation"
                        : "Create Quotation"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Product Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:px-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="border-b border-gray-200 px-4 sm:px-6 py-4 sm:py-5 flex items-center justify-between">
              <div>
                <h3 className="text-lg sm:text-xl font-serif font-semibold text-[#3d281c]">
                  Edit Product
                </h3>
                <p className="text-xs text-gray-500 mt-0.5 truncate max-w-[200px]">
                  ID: {editingProduct.id}
                </p>
              </div>
              <button
                onClick={closeEditProduct}
                className="text-gray-400 hover:text-gray-600 text-xl font-bold p-1"
              >
                ✕
              </button>
            </div>

            {/* Modal Body / Form */}
            <form onSubmit={handleUpdateProduct} className="p-4 sm:p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 px-4 py-2.5 text-sm outline-none focus:border-[#7a5235]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-sm font-medium text-gray-700">
                      Category (Master) *
                    </label>
                  </div>
                  <select
                    required
                    value={editForm.category}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, category: e.target.value }))
                    }
                    className="w-full rounded-lg border border-gray-300 bg-white text-gray-900 px-4 py-2.5 text-sm outline-none focus:border-[#7a5235]"
                  >
                    <option value="" disabled>
                      Select a category...
                    </option>
                    {/* Preserve existing category if not present in the master list */}
                    {editForm.category &&
                      !furnitureTypesList.some((t) => t.name === editForm.category) && (
                        <option value={editForm.category}>
                          {editForm.category} (Current)
                        </option>
                      )}
                    {furnitureTypesList.map((type) => (
                      <option key={type.id} value={type.name}>
                        {type.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Selling Price
                  </label>
                  <input
                    type="text"
                    value={editForm.price}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, price: e.target.value }))
                    }
                    placeholder="e.g. ₹24,999"
                    className="w-full rounded-lg border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 px-4 py-2.5 text-sm outline-none focus:border-[#7a5235]"
                  />
                  <p className="text-[11px] text-gray-400 mt-0.5">Price customer pays</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    MRP (Original Price)
                  </label>
                  <input
                    type="text"
                    value={editForm.mrp}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, mrp: e.target.value }))
                    }
                    placeholder="e.g. ₹31,999"
                    className="w-full rounded-lg border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 px-4 py-2.5 text-sm outline-none focus:border-[#7a5235]"
                  />
                  <p className="text-[11px] text-gray-400 mt-0.5">Strikethrough price</p>
                </div>
              </div>

              {/* Edit live discount preview badge */}
              {(() => {
                const editDiscount = calculateDiscount(editForm.price, editForm.mrp);
                if (!editDiscount.hasDiscount) return null;
                return (
                  <div className="flex items-center gap-2 p-3 rounded-xl bg-[#fbf5ed] border border-[#e7dccd] text-xs font-semibold text-[#8b5e3c]">
                    <span>🏷️</span>
                    <span>
                      Discount Preview: <strong className="text-emerald-700">{editDiscount.percent}% OFF</strong> • Customer saves {editDiscount.formattedSavings} (Selling: {editDiscount.formattedPrice} | MRP: {editDiscount.formattedMrp})
                    </span>
                  </div>
                );
              })()}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={editForm.description}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, description: e.target.value }))
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 px-4 py-2.5 text-sm outline-none focus:border-[#7a5235]"
                />
              </div>

              {/* Product Images (Max 5) */}
              <div className="p-4 rounded-xl bg-[#faf7f2] border border-[#e7dccd] space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Product Images (Max 5)
                    </label>
                    <p className="text-xs text-gray-500 mt-0.5">
                      First image is the <strong>Cover</strong>. Drag photos to reorder which shows first, or use ◀ ▶ buttons.
                    </p>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-white border border-[#ded5c8] text-[#7a5235]">
                    {editForm.images.length} / 5
                  </span>
                </div>

                {isCompressingImages && (
                  <div className="flex items-center justify-center gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium animate-pulse">
                    <svg className="animate-spin h-4 w-4 text-amber-600" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Optimizing & compressing images ({compressProgress.current}/{compressProgress.total})...</span>
                  </div>
                )}

                {/* Grid of Draggable Images */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {editForm.images.map((item, idx) => {
                    const isCover = idx === 0;
                    const isDragging = editDragIndex === idx;
                    const isOver = editDragOverIndex === idx;
                    const imgSrc = item.type === "existing" ? item.url : item.preview;

                    return (
                      <div
                        key={item.id}
                        draggable
                        onDragStart={(e) => {
                          setEditDragIndex(idx);
                          e.dataTransfer.effectAllowed = "move";
                          e.dataTransfer.setData("text/plain", `${idx}`);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = "move";
                          if (editDragOverIndex !== idx) setEditDragOverIndex(idx);
                        }}
                        onDragLeave={() => {
                          if (editDragOverIndex === idx) setEditDragOverIndex(null);
                        }}
                        onDragEnd={() => {
                          setEditDragIndex(null);
                          setEditDragOverIndex(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (editDragIndex !== null && editDragIndex !== idx) {
                            moveEditImage(editDragIndex, idx);
                          }
                          setEditDragIndex(null);
                          setEditDragOverIndex(null);
                        }}
                        className={`relative group rounded-xl overflow-hidden aspect-square bg-gray-100 transition-all select-none cursor-grab active:cursor-grabbing ${isDragging
                          ? "opacity-40 scale-95 ring-2 ring-dashed ring-[#7a5235]"
                          : isOver
                            ? "ring-2 ring-[#7a5235] scale-105 shadow-md"
                            : "border border-gray-200 shadow-2xs hover:shadow-sm"
                          }`}
                        title="Drag to reorder photos"
                      >
                        <img
                          src={imgSrc}
                          alt={`Photo ${idx + 1}`}
                          className="w-full h-full object-cover pointer-events-none"
                        />

                        {/* Top Badges */}
                        <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                          {isCover ? (
                            <span className="bg-[#3d281c] text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow flex items-center gap-0.5">
                              <span>★</span>
                              <span>Cover</span>
                            </span>
                          ) : (
                            <span className="bg-black/60 backdrop-blur-xs text-white text-[9px] font-semibold px-1.5 py-0.5 rounded shadow">
                              #{idx + 1}
                            </span>
                          )}
                          {item.type === "new" && (
                            <span className="bg-emerald-700 text-white text-[9px] font-bold px-1 rounded shadow">
                              New
                            </span>
                          )}
                        </div>

                        {/* Compression Savings Badge */}
                        {item.type === "new" && item.compressedSize && (
                          <div className="absolute top-1.5 right-1.5">
                            <span className="bg-emerald-600/90 backdrop-blur-xs text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow">
                              {formatBytes(item.compressedSize)} (-{item.savedPercentage}%)
                            </span>
                          </div>
                        )}

                        {/* Bottom Action Controls */}
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-1 sm:p-1.5 flex items-center justify-between opacity-90 group-hover:opacity-100 transition">
                          <div className="flex items-center gap-1">
                            {idx > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveEditImage(idx, idx - 1);
                                }}
                                className="w-5 h-5 rounded bg-white/90 hover:bg-white text-gray-800 text-[10px] font-bold flex items-center justify-center shadow transition active:scale-90"
                                title="Move left"
                              >
                                ◀
                              </button>
                            )}
                            {idx < editForm.images.length - 1 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveEditImage(idx, idx + 1);
                                }}
                                className="w-5 h-5 rounded bg-white/90 hover:bg-white text-gray-800 text-[10px] font-bold flex items-center justify-center shadow transition active:scale-90"
                                title="Move right"
                              >
                                ▶
                              </button>
                            )}
                            {!isCover && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveEditImage(idx, 0);
                                }}
                                className="px-1.5 py-0.5 rounded bg-white/90 hover:bg-white text-[#7a5235] text-[9px] font-bold shadow transition active:scale-90"
                                title="Set as primary cover photo"
                              >
                                Set Cover
                              </button>
                            )}
                          </div>

                          <span className="text-[10px] text-white/80 font-mono tracking-tighter cursor-grab">
                            ⠿
                          </span>
                        </div>

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveEditImage(idx);
                          }}
                          className="absolute top-1.5 right-1.5 bg-red-600 hover:bg-red-700 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs shadow transition active:scale-90"
                          title="Remove photo"
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}

                  {editForm.images.length < 5 && (
                    <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#cfc3b3] rounded-xl bg-white hover:bg-[#fbf9f6] cursor-pointer aspect-square transition text-center p-2">
                      <span className="text-xl">📸</span>
                      <span className="text-[10px] font-semibold text-[#5a3927] mt-1">
                        + Add Photo
                      </span>
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleSelectEditImages}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeEditProduct}
                  disabled={productsLoading}
                  className="flex-1 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={productsLoading}
                  className="flex-1 rounded-lg bg-[#5a3927] text-white px-4 py-2.5 text-sm font-medium hover:bg-[#432a1e] transition disabled:opacity-50"
                >
                  {productsLoading ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Comprehensive Order Details & Live Tracking Modal */}
      {selectedOrderDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto">
          <div className="w-full max-w-3xl rounded-2xl sm:rounded-3xl bg-white shadow-2xl border border-[#ded5c8] overflow-hidden my-auto max-h-[94vh] flex flex-col">

            {/* Modal Header */}
            <div className="border-b border-[#ded5c8] bg-[#fbf9f6] px-4 sm:px-6 py-3.5 sm:py-5 flex items-start justify-between gap-3 shrink-0">
              <div>
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                  <span className="font-mono text-base sm:text-lg font-bold text-[#7a5235]">
                    {selectedOrderDetails.order_number}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getOrderStatusBadgeClasses(
                      selectedOrderDetails.status
                    )}`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${getOrderStatusDot(
                        selectedOrderDetails.status
                      )}`}
                    />
                    <span>{selectedOrderDetails.status}</span>
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-gray-500 mt-1">
                  Placed on {formatOrderDate(selectedOrderDetails.created_at)} • Total Value: ₹{Number(selectedOrderDetails.amount).toLocaleString("en-IN")}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedOrderDetails(null)}
                className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-200 hover:text-gray-700 transition"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 sm:space-y-6">
              {/* Live Customer Portal Stepper */}
              <div className="bg-[#faf7f2] rounded-2xl p-5 border border-[#e7dccd]">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-sm font-serif font-bold text-[#3d281c] flex items-center gap-2">
                    <span>📡</span>
                    <span>Live Customer Portal Tracker Status</span>
                  </h4>
                  <span className="text-xs text-gray-500">
                    Step {ORDER_STATUS_STAGES.indexOf(selectedOrderDetails.status as any) + 1} of 6
                  </span>
                </div>

                {/* Progress Bar & Milestones */}
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                  {ORDER_STATUS_STAGES.map((stage, idx) => {
                    const currentIndex = ORDER_STATUS_STAGES.indexOf(
                      selectedOrderDetails.status as any
                    );
                    const isPassed = currentIndex >= idx;
                    const isCurrent = selectedOrderDetails.status === stage;

                    return (
                      <div
                        key={stage}
                        className={`rounded-xl p-2.5 text-center transition border ${isCurrent
                          ? "bg-[#3d281c] text-white border-[#3d281c] shadow-sm font-semibold"
                          : isPassed
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : "bg-white text-gray-400 border-gray-200"
                          }`}
                      >
                        <div className="text-[10px] font-bold uppercase tracking-wider mb-0.5">
                          {isCurrent ? "★ CURRENT" : isPassed ? "✓ DONE" : `STEP ${idx + 1}`}
                        </div>
                        <div className="text-xs truncate font-medium">
                          {stage}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Quick Advance / Change Stage Buttons */}
                <div className="mt-4 pt-4 border-t border-[#ded5c8]">
                  <p className="text-xs font-semibold text-gray-700 mb-2">
                    Click to Update Customer Tracking Stage (Changes reflect immediately on customer portal):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {ALL_ORDER_STATUSES.map((stage) => {
                      const isCurrent = selectedOrderDetails.status === stage;
                      return (
                        <button
                          key={stage}
                          type="button"
                          disabled={updatingOrderId === selectedOrderDetails.id}
                          onClick={() =>
                            handleUpdateOrderStatus(selectedOrderDetails.id, stage)
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-1.5 ${isCurrent
                            ? "bg-[#7a5235] text-white font-semibold ring-2 ring-[#7a5235]/40"
                            : "bg-white border border-[#ded5c8] text-gray-700 hover:bg-[#f5efe6]"
                            }`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${getOrderStatusDot(
                              stage
                            )}`}
                          />
                          <span>{stage}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Target Delivery Date Section */}
              <div className="bg-white rounded-2xl p-5 border border-[#e7dccd] shadow-xs">
                <h4 className="text-sm font-serif font-bold text-[#3d281c] mb-3 flex items-center gap-2">
                  <span>📅</span>
                  <span>Target Delivery Date & Address</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Expected Delivery Date
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="date"
                        value={editingDeliveryDate}
                        onChange={(e) => setEditingDeliveryDate(e.target.value)}
                        className="rounded-lg border border-gray-300 bg-white text-gray-900 px-3 py-2 text-xs outline-none focus:border-[#7a5235] flex-1"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateDeliveryDate(
                            selectedOrderDetails.id,
                            editingDeliveryDate
                          )
                        }
                        className="rounded-lg bg-[#5a3927] hover:bg-[#432a1e] text-white text-xs font-semibold px-4 py-2 transition shadow-xs"
                      >
                        Update
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Delivery Address / Destination
                    </label>
                    <p className="text-sm text-gray-800 bg-[#faf7f2] p-2.5 rounded-lg border border-[#e7dccd]">
                      📍 {selectedOrderDetails.delivery_address || selectedOrderDetails.custom_requests?.delivery_location || "Not specified"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Customer Contact & Item Specifications */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Customer Details */}
                <div className="bg-white rounded-2xl p-5 border border-[#e7dccd] shadow-xs space-y-3">
                  <h4 className="text-sm font-serif font-bold text-[#3d281c] flex items-center gap-2">
                    <span>👤</span>
                    <span>Customer Details</span>
                  </h4>
                  <div className="space-y-2 text-xs">
                    <div>
                      <span className="text-gray-500 block">Name</span>
                      <span className="text-sm font-semibold text-gray-900">
                        {selectedOrderDetails.custom_requests?.full_name || "Customer"}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500 block">Phone</span>
                      {selectedOrderDetails.custom_requests?.mobile ? (
                        <a
                          href={`tel:${selectedOrderDetails.custom_requests.mobile}`}
                          className="text-sm font-medium text-[#7a5235] hover:underline flex items-center gap-1"
                        >
                          📞 {selectedOrderDetails.custom_requests.mobile}
                        </a>
                      ) : (
                        "-"
                      )}
                    </div>
                    <div>
                      <span className="text-gray-500 block">Email</span>
                      {selectedOrderDetails.custom_requests?.email ? (
                        <a
                          href={`mailto:${selectedOrderDetails.custom_requests.email}`}
                          className="text-xs font-medium text-gray-700 hover:underline"
                        >
                          ✉️ {selectedOrderDetails.custom_requests.email}
                        </a>
                      ) : (
                        "-"
                      )}
                    </div>
                  </div>
                </div>

                {/* Quotation & CAD Specs */}
                <div className="bg-white rounded-2xl p-5 border border-[#e7dccd] shadow-xs space-y-3">
                  <h4 className="text-sm font-serif font-bold text-[#3d281c] flex items-center gap-2">
                    <span>📐</span>
                    <span>Quotation & CAD Design</span>
                  </h4>
                  <div className="space-y-2 text-xs">
                    <div>
                      <span className="text-gray-500 block">Quotation Number</span>
                      <span className="font-mono font-semibold text-gray-800">
                        {selectedOrderDetails.quotations?.quotation_number || "-"}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500 block">Approved Amount</span>
                      <span className="font-serif font-bold text-base text-[#3d281c]">
                        ₹{Number(selectedOrderDetails.amount).toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500 block">CAD / 3D Drawing</span>
                      {selectedOrderDetails.quotations?.drawing_url ? (
                        <a
                          href={selectedOrderDetails.quotations.drawing_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7a5235] bg-[#f5efe6] px-3 py-1.5 rounded-lg hover:bg-[#ebdcc8] transition mt-1"
                        >
                          <span>📐 View / Download CAD Drawing ({selectedOrderDetails.quotations.drawing_name || "File"})</span>
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                          </svg>
                        </a>
                      ) : (
                        <span className="text-gray-400">No drawing uploaded</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Full Furniture Specs */}
              {selectedOrderDetails.custom_requests && (
                <div className="bg-white rounded-2xl p-5 border border-[#e7dccd] shadow-xs space-y-3">
                  <h4 className="text-sm font-serif font-bold text-[#3d281c] flex items-center gap-2">
                    <span>🛋️</span>
                    <span>Furniture Specifications</span>
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-gray-500 block">Furniture Type</span>
                      <span className="font-semibold text-gray-800">
                        {selectedOrderDetails.custom_requests.furniture_type}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500 block">Room Usage</span>
                      <span className="font-semibold text-gray-800">
                        {selectedOrderDetails.custom_requests.room_usage || "-"}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500 block">Dimensions (L × W × H)</span>
                      <span className="font-semibold text-gray-800">
                        {[
                          selectedOrderDetails.custom_requests.length,
                          selectedOrderDetails.custom_requests.width,
                          selectedOrderDetails.custom_requests.height,
                        ]
                          .filter(Boolean)
                          .join(" × ") || "-"}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500 block">Material</span>
                      <span className="font-semibold text-gray-800">
                        {selectedOrderDetails.custom_requests.preferred_material || "-"}
                      </span>
                    </div>
                  </div>

                  {selectedOrderDetails.custom_requests.requirement && (
                    <div className="pt-2 text-xs">
                      <span className="text-gray-500 block mb-1">Customer Requirements / Notes</span>
                      <p className="bg-[#faf7f2] p-3 rounded-lg border border-[#e7dccd] text-gray-700 whitespace-pre-wrap">
                        {selectedOrderDetails.custom_requests.requirement}
                      </p>
                    </div>
                  )}

                  {selectedOrderDetails.custom_requests.reference_image_url && (
                    <div className="pt-2">
                      <span className="text-xs text-gray-500 block mb-1">Reference Image</span>
                      <a
                        href={selectedOrderDetails.custom_requests.reference_image_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block"
                      >
                        <img
                          src={selectedOrderDetails.custom_requests.reference_image_url}
                          alt="Customer reference"
                          className="h-28 w-28 object-cover rounded-xl border border-gray-200 hover:opacity-90 transition"
                        />
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="border-t border-[#ded5c8] bg-[#fbf9f6] px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedOrderDetails(null)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-gray-300 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-100 transition shadow-2xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Details & Activity Modal */}
      {selectedUserDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 sm:p-6 overflow-y-auto">
          <div className="bg-[#faf7f2] rounded-3xl border border-[#ded5c8] shadow-2xl max-w-3xl w-full overflow-hidden my-auto max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="border-b border-[#ded5c8] bg-white px-6 py-5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3.5">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-base shadow-xs shrink-0 ${selectedUserDetails.is_admin
                    ? "bg-amber-100 text-amber-900 border border-amber-300"
                    : "bg-[#f5efe6] text-[#7a5235] border border-[#e7dccd]"
                    }`}
                >
                  {(selectedUserDetails.full_name || selectedUserDetails.email || "U")
                    .split(" ")
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xl font-serif font-bold text-[#3d281c]">
                      {selectedUserDetails.full_name}
                    </h3>
                    {selectedUserDetails.id === currentUserId && (
                      <span className="text-[10px] font-bold uppercase tracking-wider bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                        You
                      </span>
                    )}
                    {selectedUserDetails.is_admin ? (
                      <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-2xs">
                        <span>👑</span>
                        <span>Admin</span>
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 px-2.5 py-0.5 rounded-full">
                        <span>👤</span>
                        <span>Customer</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">{selectedUserDetails.email}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenEditModal(selectedUserDetails)}
                  className="rounded-xl border border-[#ded5c8] bg-white px-3 py-1.5 text-xs font-semibold text-[#7a5235] hover:bg-[#faf7f2] transition flex items-center gap-1.5 shadow-2xs"
                >
                  <span>✏️</span>
                  <span>Edit Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedUserDetails(null)}
                  className="w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500 hover:text-gray-800 transition"
                  title="Close"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-6 overflow-y-auto space-y-6">
              {/* Profile Details Grid */}
              <div className="bg-white rounded-2xl p-5 border border-[#e7dccd] shadow-xs">
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
                  Account Overview
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div>
                    <span className="text-gray-500 block">Phone / Mobile</span>
                    <span className="font-semibold text-gray-800 mt-0.5 block">
                      {selectedUserDetails.mobile && selectedUserDetails.mobile !== "-"
                        ? selectedUserDetails.mobile
                        : "Not provided"}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500 block">Registered On</span>
                    <span className="font-semibold text-gray-800 mt-0.5 block">
                      {selectedUserDetails.created_at
                        ? new Date(selectedUserDetails.created_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                        : "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500 block">Custom Requests</span>
                    <span className="font-bold text-[#7a5235] text-sm mt-0.5 block">
                      {selectedUserDetails.total_requests} submitted
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500 block">Placed Orders</span>
                    <span className="font-bold text-emerald-700 text-sm mt-0.5 block">
                      {selectedUserDetails.total_orders} orders
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
                  <div className="flex items-center gap-1.5 truncate">
                    <span>UUID:</span>
                    <code className="bg-[#faf7f2] px-2 py-0.5 rounded border border-[#e7dccd] text-gray-700">
                      {selectedUserDetails.id}
                    </code>
                  </div>
                  {selectedUserDetails.last_sign_in_at && (
                    <span>
                      Last Active: {new Date(selectedUserDetails.last_sign_in_at).toLocaleDateString("en-IN")}
                    </span>
                  )}
                </div>
              </div>

              {/* User's Custom Requests */}
              {(() => {
                const userRequests = requests.filter(
                  (r) =>
                    (r.user_id && r.user_id === selectedUserDetails.id) ||
                    (r.email && r.email.toLowerCase() === selectedUserDetails.email.toLowerCase())
                );

                return (
                  <div className="bg-white rounded-2xl p-5 border border-[#e7dccd] shadow-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-serif font-bold text-[#3d281c] flex items-center gap-2">
                        <span>📋</span>
                        <span>Custom Furniture Requests ({userRequests.length})</span>
                      </h4>
                    </div>

                    {userRequests.length === 0 ? (
                      <div className="py-6 text-center bg-[#faf7f2] rounded-xl border border-dashed border-[#ded5c8]">
                        <p className="text-xs text-gray-500">No custom furniture requests from this user yet.</p>
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                        {userRequests.map((req) => (
                          <div
                            key={req.id}
                            className="bg-[#faf7f2] p-3.5 rounded-xl border border-[#ded5c8] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-[#7a5235]">
                                  {req.request_id}
                                </span>
                                <span className="font-semibold text-gray-900">
                                  {req.furniture_type}
                                </span>
                                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${getStatusClasses(req.status)}`}>
                                  {req.status}
                                </span>
                              </div>
                              <p className="text-gray-500 text-[11px]">
                                {[req.length, req.width, req.height].filter(Boolean).join(" × ") || "Standard size"} • {req.preferred_material || "Standard finish"}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setSelectedUserDetails(null);
                                setActiveTab("requests");
                              }}
                              className="text-xs font-semibold text-[#7a5235] hover:text-[#5a3927] hover:underline self-start sm:self-auto shrink-0"
                            >
                              Open in Requests →
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* User's Placed Orders */}
              {(() => {
                const userOrders = ordersList.filter(
                  (o) =>
                    (o.user_id && o.user_id === selectedUserDetails.id) ||
                    (o.custom_requests?.email &&
                      o.custom_requests.email.toLowerCase() === selectedUserDetails.email.toLowerCase())
                );

                return (
                  <div className="bg-white rounded-2xl p-5 border border-[#e7dccd] shadow-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-serif font-bold text-[#3d281c] flex items-center gap-2">
                        <span>📦</span>
                        <span>Customer Orders ({userOrders.length})</span>
                      </h4>
                    </div>

                    {userOrders.length === 0 ? (
                      <div className="py-6 text-center bg-[#faf7f2] rounded-xl border border-dashed border-[#ded5c8]">
                        <p className="text-xs text-gray-500">No confirmed orders placed by this user yet.</p>
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                        {userOrders.map((ord) => (
                          <div
                            key={ord.id}
                            className="bg-[#faf7f2] p-3.5 rounded-xl border border-[#ded5c8] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-[#3d281c]">
                                  {ord.order_number}
                                </span>
                                <span className="font-serif font-bold text-[#7a5235]">
                                  ₹{Number(ord.amount).toLocaleString("en-IN")}
                                </span>
                                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getOrderStatusBadgeClasses(ord.status)}`}>
                                  {ord.status}
                                </span>
                              </div>
                              <p className="text-gray-500 text-[11px]">
                                Placed on {new Date(ord.created_at).toLocaleDateString("en-IN")} • Target: {formatOrderDate(ord.expected_delivery_date)}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setSelectedUserDetails(null);
                                setActiveTab("orders");
                                setSelectedOrderDetails(ord);
                              }}
                              className="text-xs font-semibold text-emerald-800 hover:text-emerald-900 hover:underline self-start sm:self-auto shrink-0"
                            >
                              Track Fulfillment →
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Modal Footer */}
            <div className="border-t border-[#ded5c8] bg-[#fbf9f6] px-6 py-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleToggleAdminRole(selectedUserDetails);
                    setSelectedUserDetails(null);
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${selectedUserDetails.is_admin
                    ? "bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
                    : "bg-[#3d281c] text-white hover:bg-[#5a3927]"
                    }`}
                >
                  {selectedUserDetails.is_admin ? "Demote to Customer" : "👑 Grant Administrator Privileges"}
                </button>

                <button
                  type="button"
                  onClick={() => handleDeleteUser(selectedUserDetails)}
                  disabled={selectedUserDetails.id === currentUserId}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold transition ${selectedUserDetails.id === currentUserId
                    ? "opacity-30 cursor-not-allowed text-gray-400"
                    : "text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200"
                    }`}
                >
                  Delete User
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSelectedUserDetails(null)}
                className="px-5 py-2.5 rounded-xl border border-gray-300 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-100 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Promote Administrator Modal */}
      {showAddAdminModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl border border-[#ded5c8] shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="border-b border-[#ded5c8] px-6 py-4 flex items-center justify-between bg-[#faf7f2]">
              <div className="flex items-center gap-2">
                <span className="text-xl">👑</span>
                <h3 className="font-serif font-bold text-lg text-[#3d281c]">
                  Promote / Add Administrator
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddAdminModal(false);
                  setAddAdminEmail("");
                }}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500 hover:text-gray-800 transition text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddAdminByEmail} className="p-6 space-y-4">
              <p className="text-xs text-gray-600 leading-relaxed">
                Enter the email address of a customer who has created an account. Granting administrator privileges allows them to review custom inquiries, draft quotations, manage catalogue designs, and adjust fulfillment stages.
              </p>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                  User Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={addAdminEmail}
                  onChange={(e) => setAddAdminEmail(e.target.value)}
                  placeholder="e.g. colleague@gavika.com"
                  className="w-full rounded-xl border border-gray-300 bg-[#faf7f2] px-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-[#7a5235] focus:bg-white transition"
                />
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <span className="text-base shrink-0">ℹ️</span>
                <span>
                  The user must already have registered with this email address so their account can be located.
                </span>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddAdminModal(false);
                    setAddAdminEmail("");
                  }}
                  className="px-4 py-2.5 rounded-xl border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-100 transition"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={addAdminLoading || !addAdminEmail.trim()}
                  className="px-5 py-2.5 rounded-xl bg-[#3d281c] text-white text-xs font-semibold hover:bg-[#5a3927] transition shadow-xs disabled:opacity-50 flex items-center gap-2"
                >
                  {addAdminLoading && <span className="animate-spin text-sm">⏳</span>}
                  <span>Grant Admin Access</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create New User Modal */}
      {showCreateUserModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl border border-[#ded5c8] shadow-2xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-auto">
            {/* Header */}
            <div className="border-b border-[#ded5c8] px-6 py-4 flex items-center justify-between bg-[#faf7f2]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#f5efe6] flex items-center justify-center text-[#7a5235] font-bold text-sm">
                  👤
                </div>
                <div>
                  <h3 className="font-serif font-bold text-lg text-[#3d281c]">
                    Create New User Account
                  </h3>
                  <p className="text-xs text-gray-500">
                    Add a customer or administrator directly to Gavika Furnitech
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowCreateUserModal(false);
                  setCreateUserError("");
                }}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500 hover:text-gray-800 transition text-sm"
              >
                ✕
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleCreateUser} className="p-6 space-y-4">
              {createUserError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                  <span className="text-base shrink-0">⚠️</span>
                  <span className="flex-1 font-medium">{createUserError}</span>
                </div>
              )}

              {/* Full Name */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={createUserForm.full_name}
                  onChange={(e) =>
                    setCreateUserForm((prev) => ({ ...prev, full_name: e.target.value }))
                  }
                  placeholder="e.g. Rahul Sharma"
                  className="w-full rounded-xl border border-gray-300 bg-[#faf7f2] px-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-[#7a5235] focus:bg-white transition"
                />
              </div>

              {/* Email & Mobile */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={createUserForm.email}
                    onChange={(e) =>
                      setCreateUserForm((prev) => ({ ...prev, email: e.target.value }))
                    }
                    placeholder="name@domain.com"
                    className="w-full rounded-xl border border-gray-300 bg-[#faf7f2] px-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-[#7a5235] focus:bg-white transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    value={createUserForm.mobile}
                    onChange={(e) =>
                      setCreateUserForm((prev) => ({ ...prev, mobile: e.target.value }))
                    }
                    placeholder="e.g. 9876543210"
                    className="w-full rounded-xl border border-gray-300 bg-[#faf7f2] px-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-[#7a5235] focus:bg-white transition"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                  Temporary Password *
                </label>
                <div className="relative">
                  <input
                    type={showCreatePassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={createUserForm.password}
                    onChange={(e) =>
                      setCreateUserForm((prev) => ({ ...prev, password: e.target.value }))
                    }
                    placeholder="At least 6 characters"
                    className="w-full rounded-xl border border-gray-300 bg-[#faf7f2] pl-4 pr-12 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-[#7a5235] focus:bg-white transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCreatePassword(!showCreatePassword)}
                    className="absolute inset-y-0 right-3 flex items-center text-xs text-gray-500 hover:text-gray-800"
                  >
                    {showCreatePassword ? "Hide" : "Show"}
                  </button>
                </div>
                <p className="text-[11px] text-gray-400 mt-1">
                  The user can sign in immediately with this email and password.
                </p>
              </div>

              {/* Role Selection */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
                  Account Role
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label
                    className={`cursor-pointer rounded-xl border p-3 flex flex-col transition ${!createUserForm.is_admin
                      ? "border-[#3d281c] bg-[#faf7f2] ring-1 ring-[#3d281c]"
                      : "border-gray-200 bg-white hover:bg-gray-50"
                      }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-xs text-gray-900 flex items-center gap-1.5">
                        <span>👤</span>
                        <span>Customer</span>
                      </span>
                      <input
                        type="radio"
                        name="create_role"
                        checked={!createUserForm.is_admin}
                        onChange={() =>
                          setCreateUserForm((prev) => ({ ...prev, is_admin: false }))
                        }
                        className="accent-[#3d281c]"
                      />
                    </div>
                    <span className="text-[11px] text-gray-500 leading-snug">
                      Orders & custom requests
                    </span>
                  </label>

                  <label
                    className={`cursor-pointer rounded-xl border p-3 flex flex-col transition ${createUserForm.is_admin
                      ? "border-amber-600 bg-amber-50/70 ring-1 ring-amber-600"
                      : "border-gray-200 bg-white hover:bg-gray-50"
                      }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-xs text-amber-900 flex items-center gap-1.5">
                        <span>👑</span>
                        <span>Administrator</span>
                      </span>
                      <input
                        type="radio"
                        name="create_role"
                        checked={createUserForm.is_admin}
                        onChange={() =>
                          setCreateUserForm((prev) => ({ ...prev, is_admin: true }))
                        }
                        className="accent-amber-700"
                      />
                    </div>
                    <span className="text-[11px] text-gray-500 leading-snug">
                      Full dashboard & catalog access
                    </span>
                  </label>
                </div>
              </div>

              {/* Footer */}
              <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateUserModal(false);
                    setCreateUserError("");
                  }}
                  className="px-4 py-2.5 rounded-xl border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-100 transition"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={createUserLoading}
                  className="px-5 py-2.5 rounded-xl bg-[#3d281c] text-white text-xs font-semibold hover:bg-[#5a3927] transition shadow-xs disabled:opacity-50 flex items-center gap-2"
                >
                  {createUserLoading && <span className="animate-spin text-sm">⏳</span>}
                  <span>Create Account</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Details Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl border border-[#ded5c8] shadow-2xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-auto">
            {/* Header */}
            <div className="border-b border-[#ded5c8] px-6 py-4 flex items-center justify-between bg-[#faf7f2]">
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${editingUser.is_admin
                    ? "bg-amber-100 text-amber-900 border border-amber-300"
                    : "bg-[#f5efe6] text-[#7a5235] border border-[#e7dccd]"
                    }`}
                >
                  {(editingUser.full_name || editingUser.email || "U")
                    .split(" ")
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase()}
                </div>
                <div>
                  <h3 className="font-serif font-bold text-lg text-[#3d281c]">
                    Edit User Details
                  </h3>
                  <p className="text-xs text-gray-500 font-mono truncate max-w-xs">
                    ID: {editingUser.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingUser(null);
                  setEditUserError("");
                }}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500 hover:text-gray-800 transition text-sm"
              >
                ✕
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveEditUser} className="p-6 space-y-4">
              {editUserError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                  <span className="text-base shrink-0">⚠️</span>
                  <span className="flex-1 font-medium">{editUserError}</span>
                </div>
              )}

              {/* Full Name */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={editUserForm.full_name}
                  onChange={(e) =>
                    setEditUserForm((prev) => ({ ...prev, full_name: e.target.value }))
                  }
                  className="w-full rounded-xl border border-gray-300 bg-[#faf7f2] px-4 py-2.5 text-sm text-gray-900 outline-none focus:border-[#7a5235] focus:bg-white transition"
                />
              </div>

              {/* Email & Mobile */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={editUserForm.email}
                    onChange={(e) =>
                      setEditUserForm((prev) => ({ ...prev, email: e.target.value }))
                    }
                    className="w-full rounded-xl border border-gray-300 bg-[#faf7f2] px-4 py-2.5 text-sm text-gray-900 outline-none focus:border-[#7a5235] focus:bg-white transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    value={editUserForm.mobile}
                    onChange={(e) =>
                      setEditUserForm((prev) => ({ ...prev, mobile: e.target.value }))
                    }
                    placeholder="e.g. 9876543210"
                    className="w-full rounded-xl border border-gray-300 bg-[#faf7f2] px-4 py-2.5 text-sm text-gray-900 outline-none focus:border-[#7a5235] focus:bg-white transition"
                  />
                </div>
              </div>

              {/* Role Selection */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
                  Account Role
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label
                    className={`cursor-pointer rounded-xl border p-3 flex flex-col transition ${!editUserForm.is_admin
                      ? "border-[#3d281c] bg-[#faf7f2] ring-1 ring-[#3d281c]"
                      : "border-gray-200 bg-white hover:bg-gray-50"
                      }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-xs text-gray-900 flex items-center gap-1">
                        <span>👤</span>
                        <span>Customer</span>
                      </span>
                      <input
                        type="radio"
                        name="edit_role"
                        checked={!editUserForm.is_admin}
                        onChange={() =>
                          setEditUserForm((prev) => ({ ...prev, is_admin: false }))
                        }
                        className="accent-[#3d281c]"
                      />
                    </div>
                    <span className="text-[11px] text-gray-500">Standard shopper</span>
                  </label>

                  <label
                    className={`cursor-pointer rounded-xl border p-3 flex flex-col transition ${editUserForm.is_admin
                      ? "border-amber-600 bg-amber-50/70 ring-1 ring-amber-600"
                      : "border-gray-200 bg-white hover:bg-gray-50"
                      }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-xs text-amber-900 flex items-center gap-1">
                        <span>👑</span>
                        <span>Administrator</span>
                      </span>
                      <input
                        type="radio"
                        name="edit_role"
                        checked={editUserForm.is_admin}
                        onChange={() =>
                          setEditUserForm((prev) => ({ ...prev, is_admin: true }))
                        }
                        className="accent-amber-700"
                      />
                    </div>
                    <span className="text-[11px] text-gray-500">Full dashboard access</span>
                  </label>
                </div>
              </div>

              {/* Optional Password Reset */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                  Reset Password (Optional)
                </label>
                <div className="relative">
                  <input
                    type={showEditPassword ? "text" : "password"}
                    value={editUserForm.newPassword}
                    onChange={(e) =>
                      setEditUserForm((prev) => ({ ...prev, newPassword: e.target.value }))
                    }
                    placeholder="Leave blank to keep existing password"
                    minLength={6}
                    className="w-full rounded-xl border border-gray-300 bg-[#faf7f2] pl-4 pr-12 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-[#7a5235] focus:bg-white transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditPassword(!showEditPassword)}
                    className="absolute inset-y-0 right-3 flex items-center text-xs text-gray-500 hover:text-gray-800"
                  >
                    {showEditPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <p className="text-[11px] text-gray-400 mt-1">
                  Only enter a password if you want to override their current password.
                </p>
              </div>

              {/* Footer */}
              <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setEditingUser(null);
                    setEditUserError("");
                  }}
                  className="px-4 py-2.5 rounded-xl border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-100 transition"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={editUserLoading}
                  className="px-5 py-2.5 rounded-xl bg-[#3d281c] text-white text-xs font-semibold hover:bg-[#5a3927] transition shadow-xs disabled:opacity-50 flex items-center gap-2"
                >
                  {editUserLoading && <span className="animate-spin text-sm">⏳</span>}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Product Gallery & Details Preview Modal (Matches Furniture Screen, Full Uncropped View) */}
      {previewProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-md p-2 sm:p-4 md:p-6"
          onClick={() => setPreviewProduct(null)}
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
                    {previewProduct.product.category}
                  </span>
                  <span className="text-[11px] sm:text-xs text-white/50">
                    Photo {previewProduct.activeIndex + 1} of{" "}
                    {extractProductImages(previewProduct.product).length || 1}
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-semibold text-white mt-0.5 truncate">
                  {previewProduct.product.name}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShareProduct(previewProduct.product as any)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/90 hover:text-white px-3 py-1 text-xs font-medium transition cursor-pointer"
                  title="Share this product"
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

                {(() => {
                  const currentModalImg =
                    extractProductImages(previewProduct.product)[
                    previewProduct.activeIndex
                    ] || previewProduct.product.image_url;
                  return currentModalImg ? (
                    <a
                      href={currentModalImg}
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
                  ) : null;
                })()}

                <button
                  type="button"
                  onClick={() => setPreviewProduct(null)}
                  className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20 active:bg-white/30 hover:text-white transition"
                  aria-label="Close modal"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Main Image Showcase: 100% Full Uncropped Image */}
            <div className="relative flex-1 min-h-[300px] max-h-[68vh] sm:max-h-[75vh] bg-black/85 flex items-center justify-center overflow-hidden p-2 sm:p-4">
              {(() => {
                const currentModalImg =
                  extractProductImages(previewProduct.product)[
                  previewProduct.activeIndex
                  ] || previewProduct.product.image_url;

                if (!currentModalImg) {
                  return (
                    <div className="flex flex-col items-center justify-center p-8 text-white/50 text-center">
                      <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center text-3xl mb-3">
                        📷
                      </div>
                      <p className="text-sm font-semibold text-white/80">No Image Available</p>
                      <p className="text-xs text-white/40 mt-1">This product has no photo uploaded yet</p>
                    </div>
                  );
                }

                return (
                  <img
                    src={currentModalImg}
                    alt={previewProduct.product.name}
                    className="max-h-[66vh] sm:max-h-[73vh] max-w-full w-auto h-auto object-contain rounded-xl shadow-2xl transition-all duration-300 select-none"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = "none";
                    }}
                  />
                );
              })()}

              {/* Prev / Next Buttons */}
              {extractProductImages(previewProduct.product).length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const imgs = extractProductImages(previewProduct.product);
                      setPreviewProduct((prev) =>
                        prev
                          ? {
                            ...prev,
                            activeIndex:
                              (prev.activeIndex - 1 + imgs.length) %
                              imgs.length,
                          }
                          : null
                      );
                    }}
                    className="absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-black/70 hover:bg-black/90 text-white backdrop-blur-xs transition active:scale-95 text-xl font-bold shadow-lg cursor-pointer"
                    title="Previous photo"
                  >
                    ‹
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const imgs = extractProductImages(previewProduct.product);
                      setPreviewProduct((prev) =>
                        prev
                          ? {
                            ...prev,
                            activeIndex:
                              (prev.activeIndex + 1) % imgs.length,
                          }
                          : null
                      );
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-black/70 hover:bg-black/90 text-white backdrop-blur-xs transition active:scale-95 text-xl font-bold shadow-lg cursor-pointer"
                    title="Next photo"
                  >
                    ›
                  </button>
                </>
              )}
            </div>

            {/* Thumbnails Row (Uncropped previews) */}
            {extractProductImages(previewProduct.product).length > 1 && (
              <div className="border-t border-white/10 bg-[#141210] px-4 py-2 sm:py-2.5 overflow-x-auto scrollbar-none">
                <div className="flex gap-2.5 sm:gap-3">
                  {extractProductImages(previewProduct.product).map((imgUrl, idx) => {
                    const isCurrent = idx === previewProduct.activeIndex;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setPreviewProduct((prev) =>
                            prev ? { ...prev, activeIndex: idx } : null
                          )
                        }
                        className={`relative h-14 w-20 sm:h-16 sm:w-24 shrink-0 overflow-hidden rounded-lg border-2 bg-black/50 transition-all duration-200 ${isCurrent
                          ? "border-[#d8bd91] ring-2 ring-[#d8bd91]/50 scale-105"
                          : "border-white/20 opacity-60 hover:opacity-100"
                          }`}
                      >
                        <img
                          src={imgUrl}
                          alt=""
                          className="h-full w-full object-contain p-0.5"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Modal Footer with Product Details & Action Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-white/10 bg-[#1c1917] px-4 py-3 sm:px-6 sm:py-4">
              <div className="text-left">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#d8bd91] font-semibold">
                    Price:
                  </span>
                  <span className="text-sm sm:text-base font-bold text-white">
                    {formatPrice(previewProduct.product.price).text}
                  </span>
                  {(() => {
                    const discount = calculateDiscount(
                      previewProduct.product.price,
                      previewProduct.product.mrp
                    );
                    if (!discount.hasDiscount) return null;
                    return (
                      <>
                        <span className="text-xs text-white/50 line-through">
                          {discount.formattedMrp}
                        </span>
                        <span className="rounded-md bg-emerald-500/20 border border-emerald-500/40 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                          {discount.percent}% OFF
                        </span>
                      </>
                    );
                  })()}
                  <span className="text-xs text-white/40 font-mono ml-2">
                    ID: #{previewProduct.product.id.slice(0, 8)}
                  </span>
                </div>
                {previewProduct.product.description && (
                  <p className="text-[11px] sm:text-xs text-white/70 line-clamp-2 max-w-lg mt-0.5">
                    {previewProduct.product.description}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShareProduct(previewProduct.product as any)}
                  className="rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-semibold text-white/90 hover:text-white transition flex items-center gap-1.5 cursor-pointer"
                  title="Share this product"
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
                  onClick={() => {
                    const prod = previewProduct.product;
                    setPreviewProduct(null);
                    openEditProduct(prod);
                  }}
                  className="rounded-xl border border-[#d8bd91]/40 bg-[#8b6f47]/30 hover:bg-[#8b6f47]/50 px-4 py-2 text-xs font-semibold text-[#d8bd91] transition flex items-center gap-1.5"
                >
                  <span>✏️</span>
                  <span>Edit</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const prod = previewProduct.product;
                    setPreviewProduct(null);
                    handleDeleteProduct(prod);
                  }}
                  className="rounded-xl border border-red-500/40 bg-red-950/40 hover:bg-red-900/60 px-4 py-2 text-xs font-semibold text-red-300 transition flex items-center gap-1.5"
                >
                  <span>🗑️</span>
                  <span>Delete</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPreviewProduct(null)}
                  className="rounded-xl border border-white/20 px-4 py-2 text-xs font-semibold text-white/80 hover:bg-white/10 transition"
                >
                  Close
                </button>
              </div>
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