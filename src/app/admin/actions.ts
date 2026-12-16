"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { requireAdmin } from "@/lib/auth/session";
import { runAction, UserFacingError, type ActionResult } from "@/lib/actions";
import { connectDB } from "@/lib/db/connect";
import { AdminModel, IdCounterModel, ItemModel, MediaModel, ModuleModel, SessionModel, SubmoduleModel, UserModel } from "@/models";
import {
  adminPasswordSchema,
  brandingSchema,
  counterSchema,
  objectId,
  type BrandingInput,
  type ItemInput,
  type ModuleInput,
  type SubmoduleInput,
} from "@/lib/validation/schemas";
import * as catalog from "@/services/catalog-admin";
import { adminActor, logActivity } from "@/services/activity";
import { saveBranding } from "@/services/branding";
import { deleteMedia, toMediaDTO } from "@/services/media";
import { formatCode } from "@/services/counters";
import { z } from "zod";
import { enquiryStatusSchema, likeStatusSchema } from "@/lib/validation/schemas";
import { revokeShareSchema } from "@/lib/validation/admin";
import { setShortlistStatus } from "@/services/shortlist";
import { revokeShare } from "@/services/shares";
import { updateEnquiryStatus } from "@/services/enquiries";

function revalidateCatalog() {
  revalidatePath("/", "layout");
}

/* ── Modules ──────────────────────────────────────────────── */

export async function saveModuleAction(id: string | null, input: ModuleInput): Promise<ActionResult<{ id: string }>> {
  return runAction("saveModule", async () => {
    const admin = await requireAdmin();
    const mod = id ? await catalog.updateModule(objectId.parse(id), input) : await catalog.createModule(input);
    await logActivity(adminActor(admin), id ? "module.update" : "module.create", "module", mod._id, `${id ? "Updated" : "Created"} module ${mod.code} · ${mod.name}`);
    revalidateCatalog();
    return { id: String(mod._id) };
  });
}

export async function deleteModuleAction(id: string): Promise<ActionResult<null>> {
  return runAction("deleteModule", async () => {
    const admin = await requireAdmin();
    const mod = await catalog.softDeleteModule(objectId.parse(id));
    await logActivity(adminActor(admin), "module.delete", "module", mod._id, `Deleted module ${mod.code} · ${mod.name} (with its submodules and items moved to trash)`);
    revalidateCatalog();
    return null;
  });
}

export async function toggleActiveAction(kind: "module" | "submodule" | "item", id: string, isActive: boolean): Promise<ActionResult<null>> {
  return runAction("toggleActive", async () => {
    const admin = await requireAdmin();
    objectId.parse(id);
    await connectDB();
    const M = kind === "module" ? ModuleModel : kind === "submodule" ? SubmoduleModel : ItemModel;
    const doc = await (M as typeof ModuleModel).findOneAndUpdate({ _id: id, deletedAt: null }, { $set: { isActive: !!isActive } }, { new: true }).lean();
    if (!doc) throw new UserFacingError("Record not found.");
    if (kind === "item") {
      const it = doc as unknown as { submodule: Types.ObjectId; module: Types.ObjectId };
      await catalog.recountSubmodule(it.submodule);
      await catalog.recountModule(it.module);
    } else if (kind === "submodule") await catalog.recountModule((doc as unknown as { module: Types.ObjectId }).module);
    await logActivity(adminActor(admin), `${kind}.${isActive ? "activate" : "deactivate"}`, kind, id, `${isActive ? "Activated" : "Deactivated"} ${kind} ${doc.code} · ${doc.name}`);
    revalidateCatalog();
    return null;
  });
}

export async function reorderAction(kind: "module" | "submodule" | "item", ids: string[]): Promise<ActionResult<null>> {
  return runAction("reorder", async () => {
    const admin = await requireAdmin();
    z.array(objectId).max(1000).parse(ids);
    await catalog.reorder(kind, ids);
    await logActivity(adminActor(admin), `${kind}.reorder`, kind, null, `Reordered ${ids.length} ${kind}s`);
    revalidateCatalog();
    return null;
  });
}

/* ── Submodules ───────────────────────────────────────────── */

export async function saveSubmoduleAction(id: string | null, input: SubmoduleInput): Promise<ActionResult<{ id: string }>> {
  return runAction("saveSubmodule", async () => {
    const admin = await requireAdmin();
    const sub = id ? await catalog.updateSubmodule(objectId.parse(id), input) : await catalog.createSubmodule(input);
    await logActivity(adminActor(admin), id ? "submodule.update" : "submodule.create", "submodule", sub._id, `${id ? "Updated" : "Created"} submodule ${sub.code} · ${sub.name}`);
    revalidateCatalog();
    return { id: String(sub._id) };
  });
}

export async function deleteSubmoduleAction(id: string): Promise<ActionResult<null>> {
  return runAction("deleteSubmodule", async () => {
    const admin = await requireAdmin();
    const sub = await catalog.softDeleteSubmodule(objectId.parse(id));
    await logActivity(adminActor(admin), "submodule.delete", "submodule", sub._id, `Deleted submodule ${sub.code} · ${sub.name}`);
    revalidateCatalog();
    return null;
  });
}

/* ── Items ────────────────────────────────────────────────── */

export async function saveItemAction(id: string | null, input: ItemInput): Promise<ActionResult<{ id: string; code: string }>> {
  return runAction("saveItem", async () => {
    const admin = await requireAdmin();
    const item = id ? await catalog.updateItem(objectId.parse(id), input) : await catalog.createItem(input);
    await logActivity(adminActor(admin), id ? "item.update" : "item.create", "item", item._id, `${id ? "Updated" : "Created"} item ${item.code} · ${item.name}`);
    revalidateCatalog();
    return { id: String(item._id), code: item.code };
  });
}

export async function itemCommandAction(command: "duplicate" | "delete" | "restore" | "purge", id: string): Promise<ActionResult<{ id?: string }>> {
  return runAction("itemCommand", async () => {
    const admin = await requireAdmin();
    objectId.parse(id);
    let out: { id?: string } = {};
    if (command === "duplicate") {
      const copy = await catalog.duplicateItem(id);
      out = { id: String(copy._id) };
      await logActivity(adminActor(admin), "item.duplicate", "item", copy._id, `Duplicated item as ${copy.code}`);
    } else if (command === "delete") {
      const it = await catalog.softDeleteItem(id);
      await logActivity(adminActor(admin), "item.delete", "item", it._id, `Moved item ${it.code} · ${it.name} to trash`);
    } else if (command === "restore") {
      const it = await catalog.restoreItem(id);
      await logActivity(adminActor(admin), "item.restore", "item", it._id, `Restored item ${it.code} · ${it.name}`);
    } else {
      await catalog.purgeItem(id);
      await logActivity(adminActor(admin), "item.purge", "item", id, `Permanently deleted an item`);
    }
    revalidateCatalog();
    return out;
  });
}

/* ── Media ────────────────────────────────────────────────── */

export async function updateMediaAltAction(id: string, alt: string): Promise<ActionResult<null>> {
  return runAction("mediaAlt", async () => {
    await requireAdmin();
    objectId.parse(id);
    await connectDB();
    await MediaModel.updateOne({ _id: id }, { $set: { alt: z.string().trim().max(200).parse(alt) } });
    return null;
  });
}

export async function deleteMediaAction(id: string): Promise<ActionResult<null>> {
  return runAction("deleteMedia", async () => {
    const admin = await requireAdmin();
    const res = await deleteMedia(objectId.parse(id));
    await logActivity(adminActor(admin), "media.delete", "media", id, `Deleted image ${res.publicId}`);
    revalidatePath("/admin/media");
    return null;
  });
}

export async function getMediaAction(id: string) {
  await requireAdmin();
  objectId.parse(id);
  await connectDB();
  const m = await MediaModel.findById(id).lean();
  return m ? toMediaDTO(m as never) : null;
}

/* ── ID counters ──────────────────────────────────────────── */

export async function saveCounterAction(input: z.input<typeof counterSchema>): Promise<ActionResult<null>> {
  return runAction("saveCounter", async () => {
    const admin = await requireAdmin();
    const data = counterSchema.parse(input);
    await connectDB();
    const counter = await IdCounterModel.findById(data.id);
    if (!counter) throw new UserFacingError("Counter not found.");
    const preview = formatCode(data.format, data.prefix, data.next, data.padding);
    if (!/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(preview)) throw new UserFacingError(`Format produces an invalid code (${preview}). Use letters, numbers, - and _.`);
    Object.assign(counter, { prefix: data.prefix, next: data.next, start: data.start, padding: data.padding, format: data.format });
    await counter.save();
    if (counter.scope === "item" && counter.module) {
      // Keep module.itemPrefix in sync for display; existing item codes are never changed.
      await ModuleModel.updateOne({ _id: counter.module }, { $set: { itemPrefix: data.prefix } });
    }
    await logActivity(adminActor(admin), "counter.update", "id_counter", counter._id, `Counter ${counter.label || counter.key}: next code ${preview}`);
    revalidatePath("/admin/codes");
    return null;
  });
}

/* ── Branding ─────────────────────────────────────────────── */

export async function saveBrandingAction(input: BrandingInput): Promise<ActionResult<null>> {
  return runAction("saveBranding", async () => {
    const admin = await requireAdmin();
    const data = brandingSchema.parse(input);
    await saveBranding(data, admin.id);
    await logActivity(adminActor(admin), "branding.update", "app_settings", null, "Updated branding & appearance");
    revalidatePath("/", "layout");
    return null;
  });
}

/* ── Users ────────────────────────────────────────────────── */

export async function setUserActiveAction(id: string, isActive: boolean): Promise<ActionResult<null>> {
  return runAction("setUserActive", async () => {
    const admin = await requireAdmin();
    objectId.parse(id);
    await connectDB();
    const user = await UserModel.findByIdAndUpdate(id, { $set: { isActive: !!isActive } }, { new: true }).lean();
    if (!user) throw new UserFacingError("User not found.");
    if (!isActive) await SessionModel.updateMany({ subject: user._id, role: "USER", revokedAt: null }, { $set: { revokedAt: new Date() } });
    await logActivity(adminActor(admin), isActive ? "user.activate" : "user.deactivate", "user", user._id, `${isActive ? "Activated" : "Deactivated"} user ${user.name}`);
    revalidatePath(`/admin/users/${id}`);
    return null;
  });
}

export async function revokeUserSessionsAction(id: string): Promise<ActionResult<null>> {
  return runAction("revokeSessions", async () => {
    const admin = await requireAdmin();
    objectId.parse(id);
    await connectDB();
    await SessionModel.updateMany({ subject: id, role: "USER", revokedAt: null }, { $set: { revokedAt: new Date() } });
    await logActivity(adminActor(admin), "user.sessions.revoke", "user", id, "Signed the user out of all devices");
    return null;
  });
}

/* ── Admin account ────────────────────────────────────────── */

export async function changeAdminPasswordAction(input: z.input<typeof adminPasswordSchema>): Promise<ActionResult<null>> {
  return runAction(
    "changePassword",
    async () => {
      const admin = await requireAdmin();
      const data = adminPasswordSchema.parse(input);
      await connectDB();
      const doc = await AdminModel.findById(admin.id).select("+passwordHash");
      if (!doc || !(await bcrypt.compare(data.current, doc.passwordHash))) throw new UserFacingError("Current password is incorrect.");
      doc.passwordHash = await bcrypt.hash(data.next, 12);
      doc.passwordChangedAt = new Date();
      await doc.save();
      // Sign out every other admin session.
      await SessionModel.updateMany({ subject: doc._id, role: "ADMIN", _id: { $ne: admin.sessionId }, revokedAt: null }, { $set: { revokedAt: new Date() } });
      await logActivity(adminActor(admin), "admin.password", "admin", doc._id, "Changed password");
      return null;
    },
    "Password updated",
  );
}

/* ── Clients: shortlist status, share links ───────────────── */

export async function setShortlistStatusAction(input: z.input<typeof likeStatusSchema>): Promise<ActionResult<null>> {
  return runAction("shortlistStatus", async () => {
    const admin = await requireAdmin();
    const data = likeStatusSchema.parse(input);
    const like = await setShortlistStatus(data.likeId, data.status, admin.id);
    await logActivity(adminActor(admin), "shortlist.status", "like", data.likeId, `Marked a shortlisted item as ${data.status}`, { item: String(like.item) });
    revalidatePath(`/admin/users/${String(like.user)}`);
    return null;
  });
}

export async function revokeShareAction(input: z.input<typeof revokeShareSchema>, clientId: string): Promise<ActionResult<null>> {
  return runAction("revokeShare", async () => {
    const admin = await requireAdmin();
    const data = revokeShareSchema.parse(input);
    objectId.parse(clientId);
    await revokeShare(data.shareId, admin.id);
    await logActivity(adminActor(admin), "share.revoke", "selection_share", data.shareId, "Revoked a client's selection share link");
    revalidatePath(`/admin/users/${clientId}`);
    return null;
  });
}

/* ── Enquiries ────────────────────────────────────────────── */

export async function updateEnquiryAction(input: z.input<typeof enquiryStatusSchema>): Promise<ActionResult<null>> {
  return runAction(
    "enquiryStatus",
    async () => {
      const admin = await requireAdmin();
      const data = enquiryStatusSchema.parse(input);
      const doc = await updateEnquiryStatus(data.id, data.status, data.notes, admin.id);
      await logActivity(adminActor(admin), "enquiry.status", "enquiry", data.id, `Enquiry from ${doc.name} → ${data.status}`);
      revalidatePath("/admin/enquiries");
      revalidatePath("/admin", "layout");
      return null;
    },
    "Enquiry updated",
  );
}
