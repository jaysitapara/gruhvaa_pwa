import { z } from "zod";
import { FIELD_TYPES } from "@/types/fields";

/* Shared between client forms (react-hook-form) and server actions. */

export const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Invalid id");
const optionalObjectId = z.union([objectId, z.literal(""), z.null()]).optional().transform((v) => (v ? v : null));

export const mobileInputSchema = z.object({
  mobile: z
    .string()
    .trim()
    .min(10, "Enter a valid mobile number")
    .max(16, "Enter a valid mobile number")
    .regex(/^[+\d\s-]+$/, "Only digits are allowed"),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name").max(100),
  address: z.string().trim().min(5, "Please enter your address").max(500),
  city: z.string().trim().max(80).optional().default(""),
});

export const profileSchema = registerSchema;

export const adminLoginSchema = z.object({
  email: z.email("Enter a valid email").trim().toLowerCase().max(200),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

export const adminPasswordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password"),
    next: z
      .string()
      .min(12, "Use at least 12 characters")
      .max(200)
      .regex(/[a-z]/, "Include a lowercase letter")
      .regex(/[A-Z]/, "Include an uppercase letter")
      .regex(/\d/, "Include a number"),
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, { path: ["confirm"], message: "Passwords do not match" });

export const fieldDefinitionSchema = z.object({
  key: z.string().trim().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,49}$/, "Use letters, numbers and _ (start with a letter)"),
  label: z.string().trim().min(1, "Label required").max(80),
  type: z.enum(FIELD_TYPES),
  options: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
  unit: z.string().trim().max(16).optional(),
  group: z.string().trim().max(40).optional(),
  required: z.boolean().optional(),
  filterable: z.boolean().optional(),
  showInCard: z.boolean().optional(),
  order: z.number().int().optional(),
});

const prefix = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{1,8}$/, "1–8 letters or digits");

export const moduleSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and hyphens").max(120).optional().or(z.literal("")),
  itemPrefix: prefix,
  description: z.string().trim().max(2000).default(""),
  icon: z.string().trim().max(40).default("LayoutGrid"),
  coverImage: optionalObjectId,
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  order: z.coerce.number().int().min(0).max(100000).default(0),
  fields: z.array(fieldDefinitionSchema).max(60).default([]),
  settings: z
    .object({
      cardAspect: z.enum(["square", "portrait", "landscape"]).default("portrait"),
      showCodes: z.boolean().default(true),
      allowLikes: z.boolean().default(true),
    })
    .default({ cardAspect: "portrait", showCodes: true, allowLikes: true }),
});
export type ModuleInput = z.input<typeof moduleSchema>;

/* ── Material guidance (Submodule = item type; Category = variety) ── */
const guideLine = z.string().trim().min(1).max(300);
export const serviceLifeSchema = z.object({
  display: z.string().trim().max(40).default(""),
  note: z.string().trim().max(300).default(""),
});
export const materialGuideSchema = z.object({
  recommendedMaterials: z.array(guideLine).max(20).default([]),
  alternatives: z.array(guideLine).max(20).default([]),
  bestFor: z.string().trim().max(300).default(""),
  serviceLife: serviceLifeSchema.default({ display: "", note: "" }),
  selectionNotes: z.array(guideLine).max(20).default([]),
  shortTag: z.string().trim().max(60).default(""),
});
/** Variety-level override: only the keys that differ from the item type's guide. */
export const materialGuideOverrideSchema = z.object({
  recommendedMaterials: z.array(guideLine).max(20).optional(),
  alternatives: z.array(guideLine).max(20).optional(),
  bestFor: z.string().trim().max(300).optional(),
  serviceLife: serviceLifeSchema.optional(),
  selectionNotes: z.array(guideLine).max(20).optional(),
  shortTag: z.string().trim().max(60).optional(),
});
export type MaterialGuide = z.output<typeof materialGuideSchema>;
export type MaterialGuideOverride = z.output<typeof materialGuideOverrideSchema>;

export const ITEM_TIERS = ["basic", "standard", "premium"] as const;
export type ItemTier = (typeof ITEM_TIERS)[number];

export const categoryInputSchema = z.object({
  _id: z.string().optional(),
  name: z.string().trim().min(1).max(160),
  isActive: z.boolean().default(true),
  materialGuide: materialGuideOverrideSchema.nullish(),
});

export const submoduleSchema = z.object({
  module: objectId,
  name: z.string().trim().min(1).max(160),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(160).optional().or(z.literal("")),
  description: z.string().trim().max(2000).default(""),
  image: optionalObjectId,
  isActive: z.boolean().default(true),
  order: z.coerce.number().int().min(0).max(100000).default(0),
  categories: z.array(categoryInputSchema).max(500).default([]),
  materialGuide: materialGuideSchema.nullish(),
  // Optional (no default): forms that omit them must not reset stored values.
  isCommon: z.boolean().optional(),
  isGruhvaaPick: z.boolean().optional(),
});
export type SubmoduleInput = z.input<typeof submoduleSchema>;

const attributeValue = z.union([z.string().max(2000), z.number(), z.boolean(), z.array(z.string().max(200)).max(100), z.null()]);

export const itemSchema = z.object({
  module: objectId,
  submodule: objectId,
  category: optionalObjectId,
  name: z.string().trim().min(1).max(200),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(200).optional().or(z.literal("")),
  description: z.string().trim().max(5000).default(""),
  attributes: z.record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,49}$/), attributeValue).default({}),
  specifications: z.array(z.object({ label: z.string().trim().min(1).max(80), value: z.string().trim().min(1).max(500) })).max(100).default([]),
  variants: z
    .array(
      z.object({
        _id: z.string().optional(),
        name: z.string().trim().min(1).max(120),
        sku: z.string().trim().max(60).optional().default(""),
        image: optionalObjectId,
      }),
    )
    .max(50)
    .default([]),
  images: z
    .array(z.object({ media: objectId, alt: z.string().trim().max(200).default(""), isMain: z.boolean().default(false) }))
    .max(40)
    .default([]),
  palette: z.array(z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use #RRGGBB")).max(12).default([]),
  tags: z.array(z.string().trim().min(1).max(60)).max(40).default([]),
  relatedItems: z.array(objectId).max(24).default([]),
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  isGruhvaaPick: z.boolean().optional(),
  // "" from a select clears the tier; omitted keeps the stored value.
  tier: z.preprocess((v) => (v === "" ? null : v), z.enum(ITEM_TIERS).nullable()).optional(),
  order: z.coerce.number().int().min(0).max(1000000).default(0),
});
export type ItemInput = z.input<typeof itemSchema>;

export const counterSchema = z.object({
  id: objectId,
  prefix,
  next: z.coerce.number().int().min(0).max(99_999_999),
  start: z.coerce.number().int().min(0).max(99_999_999),
  padding: z.coerce.number().int().min(1).max(8),
  format: z
    .string()
    .trim()
    .max(40)
    .refine((f) => f.includes("{SEQ}"), "Format must include {SEQ}"),
});

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use #RRGGBB");

export const brandingSchema = z.object({
  appName: z.string().trim().min(2).max(60),
  brandName: z.string().trim().min(1).max(40),
  tagline: z.string().trim().max(120),
  gujaratiName: z.string().trim().max(40),
  pwaName: z.string().trim().min(2).max(60),
  pwaShortName: z.string().trim().min(1).max(12, "Keep the short name within 12 characters"),
  colors: z.object({
    primary: hex,
    primaryDeep: hex,
    accent: hex,
    accentInk: hex,
    background: hex,
    surface: hex,
    muted: hex,
    textMuted: hex,
    onPrimaryMuted: hex,
    theme: hex,
    text: hex.default("#2b3f35"),
    surfaceAlt: hex.default("#e8e5de"),
  }),
  typography: z.object({
    display: z.enum(["marcellus", "cormorant", "playfair"]),
    body: z.enum(["glacial", "jost", "inter", "manrope"]),
    scale: z.coerce.number().min(0.85).max(1.2),
  }),
  logo: optionalObjectId,
  loginLogo: optionalObjectId,
  favicon: optionalObjectId,
  pwaIcon: optionalObjectId,
  loginBackground: optionalObjectId,
  footer: z.object({
    text: z.string().trim().max(300),
    phone: z.string().trim().max(30),
    email: z.string().trim().max(120),
    whatsapp: z.string().trim().max(30),
    whatsappMessage: z.string().trim().max(300).default(""),
    instagram: z.string().trim().max(200),
    website: z.string().trim().max(200),
    cities: z.string().trim().max(120).default(""),
    disclaimer: z.string().trim().max(500).default(""),
  }),
  welcomeHeadline: z.string().trim().max(160),
  welcomeText: z.string().trim().max(400),
});
export type BrandingInput = z.input<typeof brandingSchema>;
export type Branding = z.output<typeof brandingSchema>;

/* ── Shortlist (likes) ─────────────────────────────────────── */
export const SHORTLIST_STATUSES = ["shortlisted", "discussed", "approved"] as const;
export type ShortlistStatus = (typeof SHORTLIST_STATUSES)[number];
export const likeNoteSchema = z.object({ itemId: objectId, note: z.string().trim().max(500) });
export const likeStatusSchema = z.object({ likeId: objectId, status: z.enum(SHORTLIST_STATUSES) });

/* ── Consultation enquiries ────────────────────────────────── */
export const PROPERTY_TYPES = ["1 BHK", "2 BHK", "3 BHK", "4 BHK+", "Villa / Bungalow", "Office / Commercial", "Other"] as const;
export const BUDGET_RANGES = ["Under ₹5 lakh", "₹5–10 lakh", "₹10–20 lakh", "₹20–35 lakh", "₹35 lakh+", "Not sure yet"] as const;
export const PREFERRED_TIMES = ["Morning (10–1)", "Afternoon (1–5)", "Evening (5–8)", "Weekend"] as const;
export const ENQUIRY_STATUSES = ["new", "contacted", "converted"] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const enquirySchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(100),
  city: z.string().trim().min(2, "Please enter your city").max(80),
  propertyType: z.enum(PROPERTY_TYPES, "Choose a property type"),
  budgetRange: z.enum(BUDGET_RANGES, "Choose a budget range"),
  preferredTime: z.enum(PREFERRED_TIMES, "Choose a time"),
  message: z.string().trim().max(1000).optional().default(""),
});
export type EnquiryInput = z.input<typeof enquirySchema>;
export const enquiryStatusSchema = z.object({ id: objectId, status: z.enum(ENQUIRY_STATUSES), notes: z.string().trim().max(2000).optional() });

/* ── OTP ───────────────────────────────────────────────────── */
export const otpVerifySchema = z.object({ code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code") });
