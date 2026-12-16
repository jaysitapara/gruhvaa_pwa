import "server-only";
import { randomUUID } from "node:crypto";
import { Types } from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/db/connect";
import { MediaModel, ModuleModel } from "@/models";
import { ALLOWED_CONTENT_TYPES, CONTENT_TYPES, MAX_UPLOAD_BYTES, folderFor, isSafeKey, storage } from "@/lib/storage";
import { UserFacingError } from "@/lib/actions";

export const uploadKindSchema = z.enum(["branding", "covers", "albums", "items", "general"]);
export type UploadKind = z.infer<typeof uploadKindSchema>;

export async function resolveFolder(kind: UploadKind, moduleId?: string | null) {
  if (kind === "branding" || !moduleId) return { folder: folderFor(kind === "branding" ? "branding" : "general"), module: null };
  if (!Types.ObjectId.isValid(moduleId)) throw new UserFacingError("Invalid module.");
  await connectDB();
  const mod = await ModuleModel.findById(moduleId).select("slug").lean();
  if (!mod) throw new UserFacingError("Module not found.");
  return { folder: folderFor(kind, mod.slug.replace(/--deleted-\d+$/, "")), module: mod._id };
}

/* File type is detected from content (magic bytes), never trusted from the browser. */
const MAGIC: { ext: string; test: (b: Buffer) => boolean }[] = [
  { ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: "png", test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: "gif", test: (b) => b.subarray(0, 4).toString("ascii") === "GIF8" },
  { ext: "webp", test: (b) => b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP" },
  { ext: "avif", test: (b) => b.subarray(4, 12).toString("ascii").startsWith("ftypavi") },
];

function imageSize(b: Buffer, ext: string): { width: number; height: number } {
  try {
    if (ext === "png") return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
    if (ext === "gif") return { width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
    if (ext === "webp") {
      const chunk = b.subarray(12, 16).toString("ascii");
      if (chunk === "VP8X") return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
      if (chunk === "VP8 ") return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
      if (chunk === "VP8L") { const bits = b.readUInt32LE(21); return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }; }
    }
    if (ext === "jpg") {
      let i = 2;
      while (i < b.length) {
        if (b[i] !== 0xff) break;
        const marker = b[i + 1];
        const len = b.readUInt16BE(i + 2);
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
        i += 2 + len;
      }
    }
  } catch {
    /* unknown */
  }
  return { width: 0, height: 0 };
}

export type StoredFile = { provider: "local" | "s3"; publicId: string; url: string; width: number; height: number; format: string; bytes: number; folder: string; originalName: string };

function detect(buf: Buffer, originalName: string) {
  const kind = MAGIC.find((m) => m.test(buf));
  if (!kind) throw new UserFacingError(`${originalName}: only JPG, PNG, WebP, AVIF or GIF images are allowed.`);
  return kind.ext;
}

function safeFolder(folder: string) {
  return folder.replace(/[^a-zA-Z0-9/_-]/g, "");
}

/** Validates and writes image bytes with the active storage driver (local disk or R2). */
export async function storeBuffer(buf: Buffer, originalName: string, folder: string): Promise<StoredFile> {
  if (buf.length > MAX_UPLOAD_BYTES) throw new UserFacingError(`${originalName}: larger than 15 MB.`);
  const ext = detect(buf, originalName);
  const dir = safeFolder(folder);
  const key = `${dir}/${randomUUID()}.${ext}`;
  const driver = storage();
  await driver.put(key, buf, CONTENT_TYPES[ext]);
  const { width, height } = imageSize(buf, ext);
  return { provider: driver.name, publicId: key, url: driver.publicUrl(key), width, height, format: ext, bytes: buf.length, folder: dir, originalName: originalName.slice(0, 200) };
}

export async function storeLocalFile(file: File, folder: string) {
  if (file.size > MAX_UPLOAD_BYTES) throw new UserFacingError("Image is larger than 15 MB.");
  return storeBuffer(Buffer.from(await file.arrayBuffer()), file.name, folder);
}

/** Downloads a remote image (used by JSON import) and stores it with the active driver. */
export async function storeRemoteImage(url: string, folder: string) {
  const u = new URL(url);
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new UserFacingError("Only http(s) image URLs are supported.");
  const res = await fetch(u, { redirect: "follow", signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new UserFacingError(`Download failed (${res.status})`);
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > MAX_UPLOAD_BYTES) throw new UserFacingError("Image is larger than 15 MB.");
  return storeBuffer(Buffer.from(await res.arrayBuffer()), u.pathname.split("/").pop() || "image", folder);
}

/* ── Direct browser uploads (S3 / R2) ─────────────────────── */

export const presignSchema = z.object({
  kind: uploadKindSchema,
  moduleId: z.string().nullable().optional(),
  filename: z.string().trim().min(1).max(200),
  contentType: z.enum(ALLOWED_CONTENT_TYPES, "Only JPG, PNG, WebP, AVIF or GIF images are allowed."),
  size: z.number().int().positive().max(MAX_UPLOAD_BYTES, "Image is larger than 15 MB."),
});

export const completeSchema = z.object({
  key: z.string().min(10).max(300),
  kind: uploadKindSchema,
  moduleId: z.string().nullable().optional(),
  originalName: z.string().trim().max(200).default(""),
});

const EXT_FOR_TYPE: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif", "image/gif": "gif" };

/** Issues a short-lived presigned PUT URL for a key inside the module's folder. */
export async function presignUpload(input: z.infer<typeof presignSchema>) {
  const driver = storage();
  if (!driver.presignPut) throw new UserFacingError("Direct uploads need STORAGE_DRIVER=s3.");
  const { folder } = await resolveFolder(input.kind, input.moduleId);
  const key = `${safeFolder(folder)}/${randomUUID()}.${EXT_FOR_TYPE[input.contentType]}`;
  const signed = await driver.presignPut(key, input.contentType, input.size);
  return { key, ...signed };
}

/**
 * Confirms a direct upload: the key must sit inside the expected folder, the object must exist,
 * be ≤15 MB, and really be an image (magic bytes). Anything else is deleted and rejected.
 */
export async function verifyDirectUpload(input: z.infer<typeof completeSchema>): Promise<{ stored: StoredFile; module: Types.ObjectId | null }> {
  const driver = storage();
  const { folder, module } = await resolveFolder(input.kind, input.moduleId);
  if (!isSafeKey(input.key) || !input.key.startsWith(`${safeFolder(folder)}/`)) throw new UserFacingError("Upload landed in an unexpected place.");
  const obj = await driver.head(input.key, 64 * 1024);
  if (!obj) throw new UserFacingError("Upload not found. Please try again.");
  const reject = async (msg: string) => {
    await driver.delete(input.key).catch(() => {});
    throw new UserFacingError(msg);
  };
  if (obj.size > MAX_UPLOAD_BYTES) await reject("Image is larger than 15 MB.");
  const kind = MAGIC.find((m) => m.test(obj.head));
  if (!kind) await reject("Only JPG, PNG, WebP, AVIF or GIF images are allowed.");
  const ext = kind!.ext;
  if (!input.key.endsWith(`.${ext}`)) await reject("The file type does not match its contents.");
  const { width, height } = imageSize(obj.head, ext);
  const originalName = input.originalName || input.key.split("/").pop() || "image";
  return {
    stored: { provider: driver.name, publicId: input.key, url: driver.publicUrl(input.key), width, height, format: ext, bytes: obj.size, folder: safeFolder(folder), originalName: originalName.slice(0, 200) },
    module,
  };
}

export async function createMediaRecord(data: StoredFile, moduleId: Types.ObjectId | null, adminId: string) {
  await connectDB();
  const doc = await MediaModel.create({ ...data, module: moduleId, uploadedBy: adminId });
  return doc.toObject();
}
