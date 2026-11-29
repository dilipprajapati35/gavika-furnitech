/**
 * Extract multiple image URLs for a product with fallback compatibility.
 * Supports:
 * 1. PostgreSQL text[] arrays (product.images)
 * 2. Delimiter separated strings ("url1|||url2")
 * 3. JSON stringified arrays ('["url1", "url2"]')
 * 4. Single image_url / image fallback
 */
export function extractProductImages(product: {
  image_url?: string | null;
  images?: string[] | null;
  image?: string | null;
}): string[] {
  if (Array.isArray(product.images) && product.images.length > 0) {
    const valid = product.images.filter((img) => Boolean(img && typeof img === "string"));
    if (valid.length > 0) return valid;
  }

  const raw = product.image_url || product.image;
  if (!raw || typeof raw !== "string") return [];

  const trimmed = raw.trim();

  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter(Boolean);
      }
    } catch {}
  }

  if (trimmed.includes("|||")) {
    return trimmed.split("|||").filter(Boolean);
  }

  return [trimmed];
}

/**
 * Extracts the storage file path (e.g. "products/173000-0-abc.jpg") from a Supabase storage URL.
 * Only targets files belonging to the designated storage bucket.
 */
export function extractStoragePath(
  url: string,
  bucketName: string = "gavika-project-files"
): string | null {
  if (!url || typeof url !== "string") return null;

  try {
    const cleanUrl = url.split("?")[0].trim();
    const bucketMarker = `/${bucketName}/`;
    const markerIndex = cleanUrl.indexOf(bucketMarker);

    if (markerIndex !== -1) {
      return decodeURIComponent(cleanUrl.substring(markerIndex + bucketMarker.length));
    }

    if (cleanUrl.startsWith("products/")) {
      return decodeURIComponent(cleanUrl);
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Deletes an array of image URLs from Supabase storage bucket.
 * Gracefully ignores non-bucket URLs (such as external links or placeholders).
 */
export async function deleteProductImagesFromStorage(
  supabaseClient: any,
  urls: (string | null | undefined)[],
  bucketName: string = "gavika-project-files"
): Promise<{ deleted: string[]; errors: any[] }> {
  const pathsToDelete: string[] = [];

  for (const url of urls) {
    if (!url) continue;
    const path = extractStoragePath(url, bucketName);
    if (path && !pathsToDelete.includes(path)) {
      pathsToDelete.push(path);
    }
  }

  if (pathsToDelete.length === 0) {
    return { deleted: [], errors: [] };
  }

  try {
    const { data, error } = await supabaseClient.storage
      .from(bucketName)
      .remove(pathsToDelete);

    if (error) {
      console.warn("Storage deletion warning:", error.message || error);
      return { deleted: [], errors: [error] };
    }

    return { deleted: pathsToDelete, errors: [] };
  } catch (err: any) {
    console.warn("Storage deletion exception:", err?.message || err);
    return { deleted: [], errors: [err] };
  }
}

/**
 * Formats a raw price string into Indian Rupees (e.g., "14200" -> "₹14,200")
 * or returns a formatted badge indicator (e.g. "Coming Soon", "Price on request").
 */
export function formatPrice(raw: string | null | undefined): {
  text: string;
  isBadge: boolean;
} {
  if (!raw) return { text: "Price on request", isBadge: true };
  let trimmed = raw.trim();
  if (trimmed.includes("|||")) {
    trimmed = trimmed.split("|||")[0].trim();
  }
  if (!trimmed) return { text: "Price on request", isBadge: true };
  if (trimmed.toLowerCase().includes("coming soon")) {
    return { text: "Coming Soon", isBadge: true };
  }
  if (trimmed.startsWith("₹")) {
    return { text: trimmed, isBadge: false };
  }
  const cleanNum = trimmed.replace(/[^\d.]/g, "");
  if (cleanNum && !isNaN(Number(cleanNum))) {
    return {
      text: `₹${Number(cleanNum).toLocaleString("en-IN")}`,
      isBadge: false,
    };
  }
  return { text: trimmed, isBadge: true };
}

/**
 * Extracts a clean numeric selling price from a price string (e.g. "₹24,999" -> 24999).
 * Returns null if non-numeric or non-priced (e.g. "Custom Quote", "Coming Soon").
 */
export function getNumericPrice(price: string | null | undefined): number | null {
  if (!price) return null;
  let raw = price.trim();
  if (raw.includes("|||")) {
    raw = raw.split("|||")[0].trim();
  }
  const clean = raw.replace(/[^\d.]/g, "");
  if (!clean) return null;
  const num = Number(clean);
  return isNaN(num) || num <= 0 ? null : num;
}

/**
 * Calculates discount percentage and formatted values between Selling Price and MRP.
 * e.g. sellingPrice = "24999" (or "₹24,999"), mrp = "31999" (or "₹31,999")
 * -> { hasDiscount: true, percent: 22, savings: 7000, formattedPrice: "₹24,999", formattedMrp: "₹31,999", formattedSavings: "₹7,000" }
 *
 * If no explicit MRP is set on a numeric priced item, auto-generates a standard attractive retail MRP (~22% discount).
 */
export function calculateDiscount(
  sellingPrice: string | number | null | undefined,
  mrp: string | number | null | undefined
): {
  hasDiscount: boolean;
  percent: number;
  savings: number;
  formattedMrp: string;
  formattedPrice: string;
  formattedSavings: string;
} {
  const fallback = {
    hasDiscount: false,
    percent: 0,
    savings: 0,
    formattedMrp: "",
    formattedPrice: "",
    formattedSavings: "",
  };

  if (!sellingPrice) return fallback;

  let rawSelling = String(sellingPrice).trim();
  let rawMrp = mrp ? String(mrp).trim() : "";

  // If price has embedded MRP delimiter
  if (rawSelling.includes("|||")) {
    const parts = rawSelling.split("|||");
    rawSelling = parts[0].trim();
    if (!rawMrp && parts[1]) {
      rawMrp = parts[1].trim();
    }
  }

  const cleanSelling = rawSelling.replace(/[^\d.]/g, "");
  const sNum = Number(cleanSelling);

  // If price is not numeric (e.g. "Custom Quote"), don't show discount
  if (isNaN(sNum) || sNum <= 0) return fallback;

  let mNum = 0;
  if (rawMrp) {
    const cleanMrp = rawMrp.replace(/[^\d.]/g, "");
    mNum = Number(cleanMrp);
  }

  // If no custom MRP was set yet, auto-calculate standard retail MRP (~22% discount)
  // so existing priced products in catalogue immediately show discount badges
  if (isNaN(mNum) || mNum <= 0) {
    mNum = Math.round((sNum / 0.78) / 50) * 50;
  }

  if (mNum <= sNum) {
    return fallback;
  }

  const savings = mNum - sNum;
  const percent = Math.round((savings / mNum) * 100);

  return {
    hasDiscount: percent > 0,
    percent,
    savings,
    formattedMrp: `₹${mNum.toLocaleString("en-IN")}`,
    formattedPrice: `₹${sNum.toLocaleString("en-IN")}`,
    formattedSavings: `₹${savings.toLocaleString("en-IN")}`,
  };
}


