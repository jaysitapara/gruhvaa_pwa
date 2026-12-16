import "server-only";

/**
 * OTP configuration.
 *   OTP_PROVIDER=none   → mobile-number sign-in without a code (development default)
 *   OTP_PROVIDER=msg91  → a 6-digit code is sent by SMS through MSG91 and must be verified
 */
export type OtpProvider = "none" | "msg91";

export function otpProvider(): OtpProvider {
  return process.env.OTP_PROVIDER?.trim().toLowerCase() === "msg91" ? "msg91" : "none";
}

export const OTP_LENGTH = 6;
export const OTP_TTL_MS = 5 * 60_000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_SECONDS = 30;

export function msg91Config() {
  const authKey = process.env.MSG91_AUTH_KEY?.trim();
  const templateId = process.env.MSG91_TEMPLATE_ID?.trim();
  if (!authKey || !templateId) throw new Error("OTP_PROVIDER=msg91 requires MSG91_AUTH_KEY and MSG91_TEMPLATE_ID");
  return { authKey, templateId };
}
