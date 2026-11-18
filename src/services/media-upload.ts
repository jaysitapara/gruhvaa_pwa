import "server-only";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import { Types } from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/db/connect";
import { MediaModel, ModuleModel } from "@/models";
import { MAX_UPLOAD_BYTES, folderFor, resolveUploadPath } from "@/lib/storage";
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

export type StoredFile = { provider: "local"; publicId: string; url: string; width: number; height: number; format: string; bytes: number; folder: string; originalName: string };

/** Validates and writes image bytes to the uploads folder. */
export async function storeBuffer(buf: Buffer, originalName: string, folder: string): Promise<StoredFile> {
  if (buf.length > MAX_UPLOAD_BYTES) throw new UserFacingError(`${originalName}: larger than 15 MB.`);
  const kind = MAGIC.find((m) => m.test(buf));
  if (!kind) throw new UserFacingError(`${originalName}: only JPG, PNG, WebP, AVIF or GIF images are allowed.`);
  const safeFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, "");
  const rel = `${safeFolder}/${randomUUID()}.${kind.ext}`;
  const target = resolveUploadPath(rel);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, buf, { flag: "wx" });
  const { width, height } = imageSize(buf, kind.ext);
  return { provider: "local", publicId: rel, url: `/uploads/${rel}`, width, height, format: kind.ext, bytes: buf.length, folder: safeFolder, originalName: originalName.slice(0, 200) };
}

export async function storeLocalFile(file: File, folder: string) {
  if (file.size > MAX_UPLOAD_BYTES) throw new UserFacingError("Image is larger than 15 MB.");
  return storeBuffer(Buffer.from(await file.arrayBuffer()), file.name, folder);
}

/** Downloads a remote image (used by JSON import) and stores it locally. */
export async function storeRemoteImage(url: string, folder: string) {
  const u = new URL(url);
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new UserFacingError("Only http(s) image URLs are supported.");
  const res = await fetch(u, { redirect: "follow", signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new UserFacingError(`Download failed (${res.status})`);
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > MAX_UPLOAD_BYTES) throw new UserFacingError("Image is larger than 15 MB.");
  return storeBuffer(Buffer.from(await res.arrayBuffer()), u.pathname.split("/").pop() || "image", folder);
}

export async function createMediaRecord(data: StoredFile, moduleId: Types.ObjectId | null, adminId: string) {
  await connectDB();
  const doc = await MediaModel.create({ ...data, module: moduleId, uploadedBy: adminId });
  return doc.toObject();
}
