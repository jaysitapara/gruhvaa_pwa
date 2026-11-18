import "server-only";
import { promises as fs } from "node:fs";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { AppSettingsModel, ItemModel, MediaModel, ModuleModel, SubmoduleModel } from "@/models";
import { resolveUploadPath } from "@/lib/storage";
import { UserFacingError } from "@/lib/actions";
import { logger } from "@/lib/logger";

export type UsageKind = "module" | "submodule" | "item" | "variant" | "branding";

export type MediaDTO = {
  _id: string;
  provider: "local";
  publicId: string;
  url: string;
  width: number;
  height: number;
  format: string;
  bytes: number;
  folder: string;
  alt: string;
  originalName: string;
  module: string | null;
  usage: { kind: UsageKind; ref: string; field: string }[];
  createdAt: string;
};

export function toMediaDTO(m: Record<string, unknown> & { _id: unknown }): MediaDTO {
  return {
    _id: String(m._id),
    provider: m.provider as MediaDTO["provider"],
    publicId: String(m.publicId),
    url: String(m.url),
    width: Number(m.width ?? 0),
    height: Number(m.height ?? 0),
    format: String(m.format ?? ""),
    bytes: Number(m.bytes ?? 0),
    folder: String(m.folder ?? ""),
    alt: String(m.alt ?? ""),
    originalName: String(m.originalName ?? ""),
    module: m.module ? String(m.module) : null,
    usage: ((m.usage as { kind: UsageKind; ref: unknown; field?: string }[]) ?? []).map((u) => ({ kind: u.kind, ref: String(u.ref), field: u.field ?? "" })),
    createdAt: m.createdAt ? new Date(m.createdAt as string).toISOString() : "",
  };
}

/**
 * Replace the usage entries an owner (kind+ref+field) has with the given media ids.
 * Keeps Media.usage accurate so we never delete an image still in use.
 */
export async function syncUsage(kind: UsageKind, ref: Types.ObjectId | string, field: string, mediaIds: (string | Types.ObjectId | null | undefined)[]) {
  const refId = new Types.ObjectId(String(ref));
  const ids = [...new Set(mediaIds.filter(Boolean).map(String))].filter((id) => Types.ObjectId.isValid(id));
  await MediaModel.updateMany(
    { usage: { $elemMatch: { kind, ref: refId, field } }, _id: { $nin: ids } },
    { $pull: { usage: { kind, ref: refId, field } } },
  );
  if (ids.length) {
    await MediaModel.updateMany(
      { _id: { $in: ids }, usage: { $not: { $elemMatch: { kind, ref: refId, field } } } },
      { $push: { usage: { kind, ref: refId, field } } },
    );
  }
}

export async function removeAllUsageFor(ref: Types.ObjectId | string) {
  const refId = new Types.ObjectId(String(ref));
  await MediaModel.updateMany({ "usage.ref": refId }, { $pull: { usage: { ref: refId } } });
}

/** Authoritative in-use check against the actual referencing collections. */
export async function findReferences(mediaId: string) {
  const id = new Types.ObjectId(mediaId);
  const [items, modules, submodules, branding] = await Promise.all([
    ItemModel.find({ $or: [{ "images.media": id }, { "variants.image": id }] }).select("name code deletedAt").limit(20).lean(),
    ModuleModel.find({ coverImage: id }).select("name code").limit(20).lean(),
    SubmoduleModel.find({ image: id }).select("name code").limit(20).lean(),
    AppSettingsModel.findOne({ key: "branding" }).lean(),
  ]);
  const brandValue = (branding?.value ?? {}) as Record<string, unknown>;
  const brandingFields = ["logo", "loginLogo", "favicon", "pwaIcon", "loginBackground"].filter((k) => String(brandValue[k] ?? "") === mediaId);
  return {
    items: items.map((i) => ({ _id: String(i._id), label: `${i.code} · ${i.name}${i.deletedAt ? " (in trash)" : ""}`, deleted: !!i.deletedAt })),
    modules: modules.map((m) => ({ _id: String(m._id), label: `${m.code} · ${m.name}` })),
    submodules: submodules.map((s) => ({ _id: String(s._id), label: `${s.code} · ${s.name}` })),
    branding: brandingFields,
    total: items.length + modules.length + submodules.length + brandingFields.length,
  };
}

async function deleteStoredFile(_provider: string, publicId: string) {
  void _provider;
  await fs.rm(resolveUploadPath(publicId), { force: true });
}

export async function deleteMedia(mediaId: string) {
  await connectDB();
  const media = await MediaModel.findById(mediaId);
  if (!media) throw new UserFacingError("Image not found.");
  const refs = await findReferences(mediaId);
  if (refs.total > 0) {
    throw new UserFacingError(`This image is still used by ${refs.total} record(s). Remove it from those records first.`);
  }
  await deleteStoredFile(media.provider, media.publicId);
  await media.deleteOne();
  return { publicId: media.publicId };
}

/** Swap the underlying file while keeping the same Media id, so every reference updates at once. */
export async function replaceMediaFile(
  mediaId: string,
  next: { provider: "local"; publicId: string; url: string; width: number; height: number; format: string; bytes: number; originalName: string },
) {
  await connectDB();
  const media = await MediaModel.findById(mediaId);
  if (!media) throw new UserFacingError("Image not found.");
  const old = { provider: media.provider, publicId: media.publicId };
  Object.assign(media, next);
  await media.save();
  try {
    if (old.publicId !== next.publicId) await deleteStoredFile(old.provider, old.publicId);
  } catch (err) {
    logger.warn("media:replace:cleanup", err);
  }
  return media;
}
