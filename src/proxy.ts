import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, USER_COOKIE, looksLikeToken } from "@/lib/auth/tokens";

/**
 * Optimistic gatekeeping only: checks a session cookie is present and redirects early.
 * Every page, server action and API handler re-validates the session against the
 * database (revocation, expiry, active account) before touching data.
 */
const PUBLIC_PREFIXES = ["/login", "/offline", "/icons/", "/api/auth/", "/uploads/", "/share/"];
const PUBLIC_EXACT = new Set(["/manifest.webmanifest", "/sw.js", "/robots.txt", "/favicon.ico"]);

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (PUBLIC_EXACT.has(pathname) || PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))) {
    if (pathname === "/login") {
      if (looksLikeToken(req.cookies.get(USER_COOKIE)?.value)) return NextResponse.redirect(new URL("/", req.url));
    }
    return NextResponse.next();
  }

  // ── Admin area ───────────────────────────────────────────
  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    const isLogin = pathname === "/admin/login";
    const ok = looksLikeToken(req.cookies.get(ADMIN_COOKIE)?.value);
    if (isLogin) return ok ? NextResponse.redirect(new URL("/admin", req.url)) : NextResponse.next();
    if (ok) return NextResponse.next();
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Admin authentication required" }, { status: 401 });
    const url = new URL("/admin/login", req.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  // ── User application ─────────────────────────────────────
  if (looksLikeToken(req.cookies.get(USER_COOKIE)?.value)) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  const url = new URL("/login", req.url);
  if (pathname !== "/") url.searchParams.set("next", pathname + search);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\.(?:png|jpg|jpeg|webp|avif|svg|ico|txt|woff2?)$).*)"],
};
