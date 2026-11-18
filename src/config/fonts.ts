import localFont from "next/font/local";
import { Cormorant_Garamond, Playfair_Display, Inter, Manrope } from "next/font/google";

/* Brand fonts — the exact files used by the Gruhvaa website (src/fonts). */
export const marcellus = localFont({ src: "../fonts/Marcellus-Regular.ttf", variable: "--font-marcellus", display: "swap", weight: "400" });
export const jost = localFont({ src: "../fonts/Jost-Variable.ttf", variable: "--font-jost", display: "swap", weight: "300 700" });
export const hindVadodara = localFont({ src: "../fonts/HindVadodara-Regular.ttf", variable: "--font-hind-vadodara", display: "swap", weight: "400", preload: false });

/* Optional alternates selectable in Admin → Branding (loaded only when chosen). */
export const cormorant = Cormorant_Garamond({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-cormorant", display: "swap", preload: false });
export const playfair = Playfair_Display({ subsets: ["latin"], weight: ["400"], variable: "--font-playfair", display: "swap", preload: false });
export const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap", preload: false });
export const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap", preload: false });

export const fontVariables = [marcellus, jost, hindVadodara, cormorant, playfair, inter, manrope].map((f) => f.variable).join(" ");
