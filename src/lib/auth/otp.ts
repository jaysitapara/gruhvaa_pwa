import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { connectDB } from "@/lib/db/connect";
import { OtpCodeModel } from "@/models";
import { msg91Config, OTP_LENGTH, OTP_MAX_ATTEMPTS, OTP_TTL_MS } from "@/config/otp";
import { logger } from "@/lib/logger";

/** Only a keyed hash of the code is stored, salted with the mobile number. */
function hashCode(mobile: string, code: string) {
  const pepper = process.env.MSG91_AUTH_KEY?.trim() || "gruhvaa-otp-pepper";
  return createHmac("sha256", pepper).update(`${mobile}:${code}`).digest("hex");
}

async function sendViaMsg91(mobile: string, code: string) {
  const { authKey, templateId } = msg91Config();
  const url = new URL("https://control.msg91.com/api/v5/otp");
  url.searchParams.set("template_id", templateId);
  url.searchParams.set("mobile", mobile);
  url.searchParams.set("otp", code);
  url.searchParams.set("otp_length", String(OTP_LENGTH));
  url.searchParams.set("otp_expiry", String(Math.round(OTP_TTL_MS / 60_000)));
  const res = await fetch(url, { method: "POST", headers: { authkey: authKey, "Content-Type": "application/json" }, body: "{}", signal: AbortSignal.timeout(10_000) });
  const body = (await res.json().catch(() => ({}))) as { type?: string; message?: string };
  if (!res.ok || body.type === "error") {
    logger.error("otp:msg91", { status: res.status, message: body.message });
    throw new Error("SMS could not be sent");
  }
}

/** Generates a fresh 6-digit code (replacing any previous one), stores its hash and sends it. */
export async function issueOtp(mobile: string) {
  await connectDB();
  const code = String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, "0");
  await OtpCodeModel.findOneAndUpdate(
    { mobile },
    { $set: { codeHash: hashCode(mobile, code), attempts: 0, expiresAt: new Date(Date.now() + OTP_TTL_MS) } },
    { upsert: true },
  );
  await sendViaMsg91(mobile, code);
}

export type OtpCheck = { ok: true } | { ok: false; reason: string };

/** Verifies a code: 5-minute expiry, at most 5 attempts, then the code is burned. */
export async function checkOtp(mobile: string, code: string): Promise<OtpCheck> {
  await connectDB();
  const doc = await OtpCodeModel.findOne({ mobile });
  if (!doc || doc.expiresAt.getTime() < Date.now()) {
    if (doc) await doc.deleteOne();
    return { ok: false, reason: "This code has expired. Tap “Resend code” for a new one." };
  }
  if (doc.attempts >= OTP_MAX_ATTEMPTS) {
    await doc.deleteOne();
    return { ok: false, reason: "Too many incorrect attempts. Request a new code." };
  }
  const expected = Buffer.from(doc.codeHash, "hex");
  const actual = Buffer.from(hashCode(mobile, code.trim()), "hex");
  if (expected.length === actual.length && timingSafeEqual(expected, actual)) {
    await doc.deleteOne(); // single use
    return { ok: true };
  }
  doc.attempts += 1;
  if (doc.attempts >= OTP_MAX_ATTEMPTS) {
    await doc.deleteOne();
    return { ok: false, reason: "Too many incorrect attempts. Request a new code." };
  }
  await doc.save();
  const left = OTP_MAX_ATTEMPTS - doc.attempts;
  return { ok: false, reason: `Incorrect code. ${left} attempt${left === 1 ? "" : "s"} left.` };
}
