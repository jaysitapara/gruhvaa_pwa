import type { Branding } from "@/lib/validation/schemas";

/**
 * Defaults mirror the live Gruhvaa website design tokens
 * (gruhvaainterior.vercel.app → :root CSS variables and footer content).
 * Admin → Branding & Appearance overrides every value at runtime.
 */
export const BRANDING_DEFAULTS: Branding = {
  appName: "Gruhvaa",
  brandName: "Gruhvaa",
  tagline: "Interiors, room by room",
  gujaratiName: "ગૃહવા",
  pwaName: "Gruhvaa",
  pwaShortName: "Gruhvaa",
  colors: {
    // Room-by-room client palette
    primary: "#1f3b33", // forest green — buttons, headings
    primaryDeep: "#2b3f35", // deep green — panels, hover
    accent: "#b08a4e", // brass — badges, Gruhvaa Pick
    accentInk: "#7e5f2b", // brass dark enough for small text
    background: "#f2eee7", // warm ivory page
    surface: "#eceae4", // limestone cards
    muted: "#dcd8cf", // stone
    textMuted: "#55665e", // sage
    onPrimaryMuted: "#bac6c0", // mint text on green
    theme: "#3a715b", // leaf green — status bar / PWA theme
    text: "#1f3b33",
    surfaceAlt: "#e8e5de", // alternate sections
  },
  typography: { display: "marcellus", body: "glacial", scale: 1 },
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
    cities: "Rajkot | Ahmedabad · across Gujarat",
    disclaimer: "Material recommendations are indicative starting points. The final grade, brand and finish are confirmed with you using physical samples.",
  },
  welcomeHeadline: "Plan your home, room by room.",
  welcomeText: "See what goes into every room, the materials we recommend for each piece, and shortlist what you love. Send it to the studio when you're ready.",
};

export const DISPLAY_FONTS = {
  marcellus: "Marcellus",
  cormorant: "Cormorant Garamond",
  playfair: "Playfair Display",
} as const;

export const BODY_FONTS = {
  glacial: "Glacial Indifference",
  jost: "Jost",
  inter: "Inter",
  manrope: "Manrope",
} as const;

