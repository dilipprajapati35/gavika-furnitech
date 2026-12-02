export interface AboutMaterialCard {
  title: string;
  text: string;
}

export interface AboutProcessStep {
  title: string;
  text: string;
}

export interface AboutQualityPhoto {
  id: string;
  label: string;
  image: string;
}

export interface ExtraAboutSection {
  id: string;
  title: string;
  text: string;
  archived?: boolean;
}

export interface AboutDetails {
  businessName: string;
  ownerName: string;
  helpline: string;
  instagram: string;
  email: string;
  whatsapp: string;
  address: string;
  heroTagline: string;
  overviewHeading: string;
  overviewStory: string;
  contactHeading: string;
  philosophyHeading: string;
  philosophy: string;
  materialsHeading: string;
  materials: AboutMaterialCard[];
  assuranceHeading: string;
  assurance: string;
  customDesignHeading: string;
  customDesignTagline: string;
  customDesignDescription: string;
  customDesignButton: string;
  processHeading: string;
  processIntro: string;
  processSteps: AboutProcessStep[];
  qualityPhotos: AboutQualityPhoto[];
  visibility: {
    heroTagline?: boolean;
    overview?: boolean;
    owner?: boolean;
    contacts?: boolean;
    address?: boolean;
    philosophy?: boolean;
    materials?: boolean;
    assurance?: boolean;
    customDesign?: boolean;
    process?: boolean;
    [key: string]: boolean | undefined;
  };
  extraSections?: ExtraAboutSection[];
}

export const ABOUT_STORAGE_KEYS = [
  "gavika-furniture-about-details",
  "ss-furniture-about-details",
];

export const DEFAULT_ABOUT_DETAILS: AboutDetails = {
  businessName: "Gavika Furnitech",
  ownerName: "Tejas Chouhan & Ankit Lohar",
  helpline: "6378575020",
  instagram: "gavikafurnitech",
  email: "gavikafurnitech@gmail.com",
  whatsapp: "6378575020",
  address: "Rajasthan, India",
  heroTagline: "Thoughtful furniture, made for the way you live.",
  overviewHeading: "About Gavika Furnitech",
  overviewStory:
    "Gavika Furnitech brings together thoughtfully selected pieces for homes and everyday spaces. Our collection balances comfort, function and enduring style to help make every room feel welcoming and distinctly yours.",
  contactHeading: "Contact our team.",
  philosophyHeading: "Furniture for real life",
  philosophy:
    "We believe the best furniture feels natural in your home: comfortable to use, considered in its design, and suited to everyday routines. Our aim is to help you create spaces that feel welcoming and distinctly yours.",
  materialsHeading: "Materials & craftsmanship",
  materials: [
    {
      title: "Materials",
      text: "Materials chosen for their look, feel and everyday practicality bring character and comfort to each space. Product-specific details are available with individual listings.",
    },
    {
      title: "Craftsmanship",
      text: "Thoughtful construction and refined finishing help create pieces that feel balanced, dependable and at home in your space.",
    },
    {
      title: "Everyday care",
      text: "Keep your furniture looking its best with regular dusting and product-specific care. Avoid excess moisture, direct heat and harsh cleaning products to help protect surfaces.",
    },
  ],
  assuranceHeading: "Customization & warranty",
  assurance:
    "Looking for a particular size, color or finish? Tell us what you have in mind and we will help you explore available options. Custom details and any applicable warranty coverage are confirmed before an order is placed.",
  customDesignHeading: "Custom Design",
  customDesignTagline: "Made for your space. Finished around your ideas.",
  customDesignDescription:
    "Choose the dimensions, materials and details that suit your home. Share your idea with us and we can start planning a piece around you.",
  customDesignButton: "Start your custom design",
  processHeading: "From idea to your doorstep",
  processIntro:
    "A thoughtful journey from your first conversation to delivery at home.",
  processSteps: [
    {
      title: "Requirement",
      text: "Tell us about your space, needs, measurements and ideas.",
    },
    {
      title: "Design & Drawing",
      text: "We shape the concept and details for your approval.",
    },
    {
      title: "Manufacturing",
      text: "The approved design moves into making and finishing.",
    },
    {
      title: "Quality Check",
      text: "We check the piece through each stage before it is packed.",
    },
    {
      title: "Delivery",
      text: "Your finished furniture is prepared for its journey to you.",
    },
  ],
  qualityPhotos: [
    {
      id: "cutting",
      label: "Cutting & Sizing",
      image:
        "https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80",
    },
    {
      id: "raw-assembly",
      label: "Raw Joinery & Assembly",
      image:
        "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=800&q=80",
    },
    {
      id: "final-assembly",
      label: "Final Finishing & Polish",
      image:
        "https://images.unsplash.com/photo-1538688525198-9b88f6f53126?auto=format&fit=crop&w=800&q=80",
    },
    {
      id: "packaging",
      label: "Protective Transit Packaging",
      image:
        "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=800&q=80",
    },
  ],
  visibility: {
    heroTagline: true,
    overview: true,
    owner: true,
    contacts: true,
    address: true,
    philosophy: true,
    materials: true,
    assurance: true,
    customDesign: true,
    process: true,
  },
  extraSections: [],
};

export const ABOUT_VISIBILITY_CONTROLS: {
  key: keyof AboutDetails["visibility"];
  label: string;
  description: string;
}[] = [
  { key: "heroTagline", label: "Hero Tagline", description: "Main headline displayed at top of About page" },
  { key: "overview", label: "Brand Overview Card", description: "Heritage & Craft story section" },
  { key: "owner", label: "Owner / Founder Name", description: "Founder signature inside Overview card" },
  { key: "contacts", label: "Direct Contact Card", description: "Phone, WhatsApp, Email & Instagram box" },
  { key: "address", label: "Workshop Address", description: "Studio location shown in Contact card" },
  { key: "philosophy", label: "Design Philosophy", description: "Dark luxury banner highlighting values" },
  { key: "materials", label: "Materials & Craftsmanship", description: "3-card numbered quality section" },
  { key: "process", label: "5-Step Process Timeline", description: "Journey from idea to doorstep & workshop photos" },
  { key: "customDesign", label: "Custom Design CTA", description: "Banner linking to Custom Furniture tool" },
  { key: "assurance", label: "Customization & Warranty", description: "Trust & guarantee details card" },
];

/**
 * Normalizes any partial/stored About object into a complete AboutDetails object.
 */
export function normalizeAboutDetails(raw: unknown): AboutDetails {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_ABOUT_DETAILS,
      visibility: { ...DEFAULT_ABOUT_DETAILS.visibility },
      materials: DEFAULT_ABOUT_DETAILS.materials.map((m) => ({ ...m })),
      processSteps: DEFAULT_ABOUT_DETAILS.processSteps.map((s) => ({ ...s })),
      qualityPhotos: DEFAULT_ABOUT_DETAILS.qualityPhotos.map((q) => ({ ...q })),
      extraSections: [],
    };
  }

  const obj = raw as Record<string, unknown>;
  const visObj =
    obj.visibility && typeof obj.visibility === "object"
      ? (obj.visibility as Record<string, boolean | undefined>)
      : {};

  return {
    ...DEFAULT_ABOUT_DETAILS,
    ...(obj as Partial<AboutDetails>),
    visibility: {
      ...DEFAULT_ABOUT_DETAILS.visibility,
      ...visObj,
    },
    materials:
      Array.isArray(obj.materials) && obj.materials.length > 0
        ? obj.materials.map((m) => {
            const item = (m && typeof m === "object" ? m : {}) as Record<string, unknown>;
            return {
              title: String(item.title ?? ""),
              text: String(item.text ?? ""),
            };
          })
        : DEFAULT_ABOUT_DETAILS.materials.map((m) => ({ ...m })),
    processSteps:
      Array.isArray(obj.processSteps) && obj.processSteps.length > 0
        ? obj.processSteps.map((s) => {
            const item = (s && typeof s === "object" ? s : {}) as Record<string, unknown>;
            return {
              title: String(item.title ?? ""),
              text: String(item.text ?? ""),
            };
          })
        : DEFAULT_ABOUT_DETAILS.processSteps.map((s) => ({ ...s })),
    qualityPhotos:
      Array.isArray(obj.qualityPhotos) && obj.qualityPhotos.length > 0
        ? obj.qualityPhotos.map((q, idx: number) => {
            const item = (q && typeof q === "object" ? q : {}) as Record<string, unknown>;
            return {
              id: String(item.id ?? ["cutting", "raw-assembly", "final-assembly", "packaging"][idx] ?? `stage-${idx + 1}`),
              label: String(item.label ?? ""),
              image: String(item.image ?? ""),
            };
          })
        : DEFAULT_ABOUT_DETAILS.qualityPhotos.map((q) => ({ ...q })),
    extraSections: Array.isArray(obj.extraSections)
      ? obj.extraSections.map((sec, idx: number) => {
          const item = (sec && typeof sec === "object" ? sec : {}) as Record<string, unknown>;
          return {
            id: String(item.id ?? `about-section-${idx + 1}`),
            title: String(item.title ?? ""),
            text: String(item.text ?? ""),
            archived: Boolean(item.archived),
          };
        })
      : [],
  };
}

/**
 * Reads About details from localStorage or returns DEFAULT_ABOUT_DETAILS.
 */
export function getStoredAboutDetails(): AboutDetails {
  if (typeof window === "undefined") return DEFAULT_ABOUT_DETAILS;

  for (const key of ABOUT_STORAGE_KEYS) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return normalizeAboutDetails(parsed);
        }
      }
    } catch {
      // Continue to next key or fallback
    }
  }

  return normalizeAboutDetails(null);
}

/**
 * Writes About details to localStorage so open browser tabs sync immediately.
 */
export function saveStoredAboutDetails(details: AboutDetails): AboutDetails {
  const normalized = normalizeAboutDetails(details);
  if (typeof window !== "undefined") {
    try {
      const serialized = JSON.stringify(normalized);
      localStorage.setItem(ABOUT_STORAGE_KEYS[0], serialized);
    } catch {
      // Ignore quota errors if localStorage is full
    }
  }
  return normalized;
}
