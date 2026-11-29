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
          return {
            ...DEFAULT_ABOUT_DETAILS,
            ...parsed,
            visibility: {
              ...DEFAULT_ABOUT_DETAILS.visibility,
              ...(parsed.visibility || {}),
            },
            materials: Array.isArray(parsed.materials) && parsed.materials.length > 0
              ? parsed.materials
              : DEFAULT_ABOUT_DETAILS.materials,
            processSteps: Array.isArray(parsed.processSteps) && parsed.processSteps.length > 0
              ? parsed.processSteps
              : DEFAULT_ABOUT_DETAILS.processSteps,
            qualityPhotos: Array.isArray(parsed.qualityPhotos) && parsed.qualityPhotos.length > 0
              ? parsed.qualityPhotos
              : DEFAULT_ABOUT_DETAILS.qualityPhotos,
            extraSections: Array.isArray(parsed.extraSections)
              ? parsed.extraSections
              : [],
          };
        }
      }
    } catch {
      // Continue to next key or fallback
    }
  }

  return DEFAULT_ABOUT_DETAILS;
}
