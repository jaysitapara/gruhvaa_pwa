"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { runAction, type ActionResult } from "@/lib/actions";
import { enforceRateLimit } from "@/lib/rate-limit";
import { enquirySchema, likeNoteSchema, objectId, profileSchema, type EnquiryInput } from "@/lib/validation/schemas";
import { setLike } from "@/services/likes";
import { connectDB } from "@/lib/db/connect";
import { UserModel } from "@/models";
import { logActivity } from "@/services/activity";
import { recordView } from "@/services/catalog";
import { setShortlistNote } from "@/services/shortlist";
import { createShareLink } from "@/services/shares";
import { createEnquiry } from "@/services/enquiries";
import { getBranding } from "@/services/branding";
import { getClientInfo } from "@/lib/auth/request";
import { getCurrentUser } from "@/lib/auth/session";
import { headers } from "next/headers";

export async function toggleLikeAction(itemId: string, liked: boolean): Promise<ActionResult<{ liked: boolean; count: number }>> {
  return runAction("toggleLike", async () => {
    const user = await requireUser();
    objectId.parse(itemId);
    await enforceRateLimit("like", user.id, 240, 60);
    const res = await setLike(user.id, itemId, Boolean(liked));
    // Cached screens (My Likes, home rail) must reflect the change on next visit.
    revalidatePath("/my-home");
    revalidatePath("/");
    return res;
  });
}

export async function updateProfileAction(input: { name: string; address: string; city?: string }): Promise<ActionResult<{ ok: true }>> {
  return runAction(
    "updateProfile",
    async () => {
      const user = await requireUser();
      const data = profileSchema.parse(input);
      await connectDB();
      // Mobile number is the account identity and cannot be changed here.
      await UserModel.updateOne({ _id: user.id }, { $set: { name: data.name, address: data.address, city: data.city ?? "" } });
      await logActivity({ kind: "USER", id: user.id, name: data.name }, "user.profile", "user", user.id, `${data.name} updated their profile`);
      revalidatePath("/profile");
      return { ok: true as const };
    },
    "Profile updated",
  );
}

export async function recordViewAction(itemId: string) {
  try {
    const user = await requireUser();
    objectId.parse(itemId);
    await recordView(user.id, itemId);
  } catch {
    /* non-critical */
  }
}

/* ── My Home ──────────────────────────────────────────────── */

/** Saves the client's own note on a shortlisted item. */
export async function saveNoteAction(input: { itemId: string; note: string }): Promise<ActionResult<{ note: string }>> {
  return runAction("saveNote", async () => {
    const user = await requireUser();
    const data = likeNoteSchema.parse(input);
    await enforceRateLimit("note", user.id, 120, 60);
    await setShortlistNote(user.id, data.itemId, data.note);
    revalidatePath("/my-home");
    return { note: data.note };
  });
}

/** Absolute origin for links: NEXT_PUBLIC_APP_URL, else the request's own host. */
async function appOrigin() {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (fromEnv && !/localhost|127\.0\.0\.1/.test(fromEnv)) return fromEnv.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return host ? `${proto}://${host}` : (fromEnv ?? "http://localhost:3000").replace(/\/$/, "");
}

/**
 * "Send to Gruhvaa": creates a 90-day share link to the client's selection PDF and
 * returns a WhatsApp link with a ready-to-send message for the studio.
 */
export async function sendToGruhvaaAction(): Promise<ActionResult<{ whatsappUrl: string; shareUrl: string }>> {
  return runAction("sendToGruhvaa", async () => {
    const user = await requireUser();
    await enforceRateLimit("share", user.id, 10, 3600);
    const [link, b] = await Promise.all([createShareLink(user.id, await appOrigin()), getBranding()]);
    const number = (b.footer.whatsapp || "919104297422").replace(/\D/g, "");
    const text = `Hello Gruhvaa, this is ${user.name}${user.city ? ` from ${user.city}` : ""}. Here is my home selection: ${link}`;
    await logActivity({ kind: "USER", id: user.id, name: user.name }, "user.share", "user", user.id, `${user.name} sent their selection to the studio`);
    return { whatsappUrl: `https://wa.me/${number}?text=${encodeURIComponent(text)}`, shareUrl: link };
  });
}

/** Consultation request → enquiries (works signed in or out; rate-limited per IP and per client). */
export async function submitEnquiryAction(input: EnquiryInput): Promise<ActionResult<{ ok: true }>> {
  return runAction(
    "submitEnquiry",
    async () => {
      const data = enquirySchema.parse(input);
      const user = await getCurrentUser();
      const { ip } = await getClientInfo();
      await enforceRateLimit("enquiry:ip", ip, 5, 3600);
      if (user) await enforceRateLimit("enquiry:user", user.id, 3, 3600);
      const doc = await createEnquiry(data, user ? { id: user.id, mobile: user.mobile } : null);
      await logActivity(user ? { kind: "USER", id: user.id, name: user.name } : { kind: "SYSTEM" }, "enquiry.create", "enquiry", doc._id, `Consultation request from ${data.name} (${data.city})`);
      return { ok: true as const };
    },
    "Thank you — the studio will call you soon.",
  );
}
