/**
 * Opaque session tokens: 256-bit random values. Only a SHA-256 hash is stored in
 * MongoDB, so a database leak does not expose usable cookies. No signing secret needed.
 * Safe to import from the proxy (Web Crypto only, no database access).
 */
export type Role = "ADMIN" | "USER";

export const USER_COOKIE = "gv_session";
export const ADMIN_COOKIE = "gv_admin";
export const REG_COOKIE = "gv_reg";

export function generateToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function hashToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Cheap shape check for the proxy's optimistic redirects (authoritative check is server-side). */
export function looksLikeToken(v: string | undefined): v is string {
  return !!v && /^[a-f0-9]{64}$/.test(v);
}
