import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { env, isProduction } from "@/config/env";
import { AdminModel, SessionModel, UserModel } from "@/models";
import { getClientInfo } from "./request";
import { ADMIN_COOKIE, USER_COOKIE, generateToken, hashToken, looksLikeToken, type Role } from "./tokens";

export type CurrentUser = {
  id: string;
  sessionId: string;
  name: string;
  mobile: string;
  address: string;
  city: string;
  createdAt: string;
};

export type CurrentAdmin = {
  id: string;
  sessionId: string;
  name: string;
  email: string;
};

const cookieFor = (role: Role) => (role === "ADMIN" ? ADMIN_COOKIE : USER_COOKIE);

export async function createSession(role: Role, subjectId: Types.ObjectId | string) {
  await connectDB();
  const { ip, userAgent } = await getClientInfo();
  const ttlMs = role === "ADMIN" ? env.adminSessionHours * 3600_000 : env.userSessionDays * 86400_000;
  const expiresAt = new Date(Date.now() + ttlMs);
  const token = generateToken();
  await SessionModel.create({ tokenHash: await hashToken(token), subject: subjectId, role, expiresAt, ip, userAgent });
  const jar = await cookies();
  jar.set(cookieFor(role), token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    priority: "high",
  });
}

export async function destroySession(role: Role) {
  const jar = await cookies();
  const token = jar.get(cookieFor(role))?.value;
  if (looksLikeToken(token)) {
    await connectDB();
    await SessionModel.updateOne({ tokenHash: await hashToken(token), role }, { $set: { revokedAt: new Date(), expiresAt: new Date() } });
  }
  jar.delete(cookieFor(role));
}

async function loadSession(role: Role) {
  const jar = await cookies();
  const token = jar.get(cookieFor(role))?.value;
  if (!looksLikeToken(token)) return null;
  await connectDB();
  // Role comes from the stored session, never from the browser.
  const session = await SessionModel.findOne({ tokenHash: await hashToken(token) }).lean();
  if (!session || session.revokedAt || session.role !== role) return null;
  if (session.expiresAt.getTime() < Date.now()) return null;
  // Touch at most every 10 minutes to avoid a write per request.
  if (Date.now() - new Date(session.lastSeenAt).getTime() > 600_000) {
    void SessionModel.updateOne({ _id: session._id }, { $set: { lastSeenAt: new Date() } }).exec();
  }
  return session;
}

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await loadSession("USER");
  if (!session) return null;
  const user = await UserModel.findById(session.subject).select("name mobile address city isActive createdAt").lean();
  if (!user || !user.isActive) return null;
  return {
    id: String(user._id),
    sessionId: String(session._id),
    name: user.name,
    mobile: user.mobile,
    address: user.address ?? "",
    city: user.city ?? "",
    createdAt: new Date(user.createdAt as unknown as Date).toISOString(),
  };
});

export const getCurrentAdmin = cache(async (): Promise<CurrentAdmin | null> => {
  const session = await loadSession("ADMIN");
  if (!session) return null;
  const admin = await AdminModel.findById(session.subject).select("name email isActive").lean();
  if (!admin || !admin.isActive) return null;
  return { id: String(admin._id), sessionId: String(session._id), name: admin.name, email: admin.email };
});

import { AuthError } from "./errors";
export { AuthError };

/** For pages / layouts: redirect when not authenticated. */
// A signed cookie can outlive its DB session (revoked, expired, account disabled).
// Route through the sign-out handler so the stale cookie is cleared — avoids redirect loops.
export async function requireUserPage(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/api/auth/signout?role=user");
  return user;
}

export async function requireAdminPage(): Promise<CurrentAdmin> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/api/auth/signout?role=admin");
  return admin;
}

/** Only allow same-origin relative redirect targets. */
export function safeNext(next: string | null | undefined, fallback: string) {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}

/** For server actions / route handlers: throw AuthError. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError(401);
  return user;
}

export async function requireAdmin(): Promise<CurrentAdmin> {
  const admin = await getCurrentAdmin();
  if (!admin) throw new AuthError(401, "Admin authentication required");
  return admin;
}
