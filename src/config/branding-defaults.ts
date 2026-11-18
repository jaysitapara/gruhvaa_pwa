import type { Branding } from "@/lib/validation/schemas";

/**
 * Defaults mirror the live Gruhvaa website design tokens
 * (gruhvaainterior.vercel.app → :root CSS variables and footer content).
 * Admin → Branding & Appearance overrides every value at runtime.
 */
export const BRANDING_DEFAULTS: Branding = {
  appName: "Gruhvaa Interior",
  brandName: "Gruhvaa",
  tagline: "Interior design studio",
  gujaratiName: "ગૃહવા",
  pwaName: "Gruhvaa Interior",
  pwaShortName: "Gruhvaa",
  colors: {
    primary: "#1f3b33", // --green
    primaryDeep: "#15302a", // --green-deep
    accent: "#b08a4e", // --brass
    accentInk: "#7e5f2b", // --brass-ink
    background: "#eceae4", // --limestone
    surface: "#f5f4f0", // --paper
    muted: "#dcd8cf", // --stone
    textMuted: "#55665e", // --sage
    onPrimaryMuted: "#bac6c0", // --mint
    theme: "#1f3b33",
  },
  typography: { display: "marcellus", body: "jost", scale: 1 },
  logo: null,
  loginLogo: null,
  favicon: null,
  pwaIcon: null,
  loginBackground: null,
  footer: {
    text: "Interiors for homes and workplaces across Gujarat. Design-only service outside Gujarat.",
    phone: "+91 91042 97422",
    email: "gruhvaa.interior@gmail.com",
    whatsapp: "919104297422",
    whatsappMessage: "Hello Gruhvaa Interior, I would like to discuss my interior project.",
    instagram: "https://www.instagram.com/gruhvaa",
    website: "https://gruhvaainterior.vercel.app",
  },
  welcomeHeadline: "Every material, finish and idea for your home — in one place.",
  welcomeText: "Explore curated libraries from the Gruhvaa studio, save what you love, and build your selection with us.",
};

export const DISPLAY_FONTS = {
  marcellus: "Marcellus",
  cormorant: "Cormorant Garamond",
  playfair: "Playfair Display",
} as const;

export const BODY_FONTS = {
  jost: "Jost",
  inter: "Inter",
  manrope: "Manrope",
} as const;
