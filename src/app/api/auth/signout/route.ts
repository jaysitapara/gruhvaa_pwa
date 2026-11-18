import { NextResponse, type NextRequest } from "next/server";
import { destroySession } from "@/lib/auth/session";
import { logger } from "@/lib/logger";

/** Clears a (possibly stale) session cookie and returns to the right login screen. */
async function handle(req: NextRequest) {
  const role = req.nextUrl.searchParams.get("role") === "admin" ? "ADMIN" : "USER";
  try {
    await destroySession(role);
  } catch (err) {
    logger.warn("signout", err);
  }
  const res = NextResponse.redirect(new URL(role === "ADMIN" ? "/admin/login" : "/login", req.url), 303);
  res.cookies.delete(role === "ADMIN" ? "gv_admin" : "gv_session");
  return res;
}

export const GET = handle;
export const POST = handle;
