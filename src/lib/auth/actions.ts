"use server";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connectDB } from "@/lib/db/connect";
import { AdminModel, PendingRegistrationModel, UserModel } from "@/models";
import { isProduction } from "@/config/env";
import { runAction, UserFacingError, type ActionResult } from "@/lib/actions";
import { enforceRateLimit } from "@/lib/rate-limit";
import { adminLoginSchema, mobileInputSchema, registerSchema } from "@/lib/validation/schemas";
import { logActivity } from "@/services/activity";
import { getClientInfo } from "./request";
import { normalizeMobile } from "./mobile";
import { createSession, destroySession } from "./session";
import { REG_COOKIE, generateToken, hashToken, looksLikeToken } from "./tokens";

/* ── User: mobile number sign-in (no OTP) ─────────────────── */

/**
 * Returning users are signed in by mobile number. New numbers receive a short-lived,
 * httpOnly, signed registration ticket and continue to the registration form.
 */
export async function mobileLoginAction(input: { mobile: string }): Promise<ActionResult<{ next: "home" | "register"; mobile: string }>> {
  return runAction("mobileLogin", async () => {
    const { mobile: raw } = mobileInputSchema.parse(input);
    const mobile = normalizeMobile(raw);
    if (!mobile) throw new UserFacingError("Enter a valid mobile number.");
    const { ip } = await getClientInfo();
    await enforceRateLimit("login:ip", ip, 30, 900);
    await enforceRateLimit("login:mobile", mobile, 10, 900);

    await connectDB();
    const user = await UserModel.findOne({ mobile });
    if (user) {
      if (!user.isActive) throw new UserFacingError("This account has been deactivated. Please contact the studio.");
      user.lastLoginAt = new Date();
      user.loginCount = (user.loginCount ?? 0) + 1;
      await user.save();
      await createSession("USER", user._id);
      await logActivity({ kind: "USER", id: user._id, name: user.name }, "user.login", "user", user._id, `${user.name} signed in`);
      return { next: "home" as const, mobile };
    }
    const expires = new Date(Date.now() + 15 * 60_000);
    const ticket = generateToken();
    await PendingRegistrationModel.create({ tokenHash: await hashToken(ticket), mobile, expiresAt: expires });
    (await cookies()).set(REG_COOKIE, ticket, { httpOnly: true, secure: isProduction, sameSite: "strict", path: "/", expires });
    return { next: "register" as const, mobile };
  });
}

export async function completeRegistrationAction(input: { name: string; address: string; city?: string }): Promise<ActionResult<{ ok: true }>> {
  return runAction("register", async () => {
    const data = registerSchema.parse(input);
    const jar = await cookies();
    const raw = jar.get(REG_COOKIE)?.value;
    await connectDB();
    const ticket = looksLikeToken(raw) ? await PendingRegistrationModel.findOneAndDelete({ tokenHash: await hashToken(raw) }).lean() : null;
    if (!ticket || ticket.expiresAt.getTime() < Date.now()) throw new UserFacingError("Your session expired. Please enter your mobile number again.");
    let user = await UserModel.findOne({ mobile: ticket.mobile });
    if (!user) {
      user = await UserModel.create({ ...data, mobile: ticket.mobile, lastLoginAt: new Date(), loginCount: 1 });
      await logActivity({ kind: "USER", id: user._id, name: user.name }, "user.register", "user", user._id, `${user.name} registered`);
    }
    jar.delete(REG_COOKIE);
    await createSession("USER", user._id);
    return { ok: true as const };
  });
}

export async function logoutUserAction() {
  await destroySession("USER");
  redirect("/login");
}

/* ── Admin: email + password ──────────────────────────────── */

// Used to keep timing constant when the email does not exist.
let dummyHash: string | null = null;
const getDummyHash = async () => (dummyHash ??= await bcrypt.hash("gruhvaa-timing-equaliser", 12));

export async function adminLoginAction(input: { email: string; password: string }): Promise<ActionResult<{ ok: true }>> {
  return runAction("adminLogin", async () => {
    const { email, password } = adminLoginSchema.parse(input);
    const { ip } = await getClientInfo();
    await enforceRateLimit("admin-login:ip", ip, 20, 900);
    await enforceRateLimit("admin-login:email", email, 8, 900);
    await connectDB();
    const admin = await AdminModel.findOne({ email }).select("+passwordHash");
    const valid = await bcrypt.compare(password, admin?.passwordHash ?? (await getDummyHash()));
    if (admin?.lockedUntil && admin.lockedUntil.getTime() > Date.now()) {
      throw new UserFacingError("Too many failed attempts. This account is locked for 15 minutes.");
    }
    if (!admin || !valid || !admin.isActive) {
      if (admin) {
        admin.failedLogins = (admin.failedLogins ?? 0) + 1;
        if (admin.failedLogins >= 5) {
          admin.lockedUntil = new Date(Date.now() + 15 * 60_000);
          admin.failedLogins = 0;
        }
        await admin.save();
      }
      throw new UserFacingError("Incorrect email or password.");
    }
    admin.failedLogins = 0;
    admin.lockedUntil = null;
    admin.lastLoginAt = new Date();
    await admin.save();
    await createSession("ADMIN", admin._id);
    await logActivity({ kind: "ADMIN", id: admin._id, name: admin.name }, "admin.login", "admin", admin._id, `${admin.name} signed in`, { ip });
    return { ok: true as const };
  });
}

export async function logoutAdminAction() {
  await destroySession("ADMIN");
  redirect("/admin/login");
}
