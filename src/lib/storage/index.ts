import "server-only";
import path from "node:path";
import { promises as fs } from "node:fs";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "@/config/env";

/**
 * Image storage adapter.
 *  STORAGE_DRIVER=local (default) → files in <project>/uploads (or UPLOAD_DIR), served by /uploads/[...path].
 *    Needs a persistent disk (dev machine, VPS, Docker volume). Serverless hosts lose these files.
 *  STORAGE_DRIVER=s3 → any S3-compatible bucket (Cloudflare R2). Browsers upload directly with
 *    presigned PUT URLs, so uploads never pass through Vercel's 4.5 MB request limit.
 */
export const ALLOWED_FORMATS = ["jpg", "png", "webp", "avif", "gif"] as const;
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
export const ALLOWED_CONTENT_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"] as const;

export const UPLOAD_ROOT = path.resolve(process.env.UPLOAD_DIR?.trim() || path.join(process.cwd(), "uploads"));

/** gruhvaa/modules/<module-slug>/<kind>  or  gruhvaa/branding */
export function folderFor(kind: "branding" | "covers" | "albums" | "items" | "general", moduleSlug?: string | null) {
  if (kind === "branding") return "gruhvaa/branding";
  if (!moduleSlug) return "gruhvaa/general";
  return `gruhvaa/modules/${moduleSlug.replace(/[^a-z0-9-]/g, "")}/${kind}`;
}

/** Resolves a stored relative path safely inside UPLOAD_ROOT (prevents path traversal). */
export function resolveUploadPath(rel: string) {
  const target = path.resolve(UPLOAD_ROOT, rel);
  if (!target.startsWith(UPLOAD_ROOT + path.sep)) throw new Error("Unsafe media path");
  return target;
}

export const CONTENT_TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif", gif: "image/gif" };

/** Storage keys are always of the form gruhvaa/<folders>/<uuid>.<ext>. */
export function isSafeKey(key: string) {
  return /^gruhvaa\/[a-z0-9/_-]+\/[a-f0-9-]{36}\.(jpg|png|webp|avif|gif)$/i.test(key) && !key.includes("..");
}

export type StorageDriver = {
  name: "local" | "s3";
  put(key: string, bytes: Buffer, contentType: string): Promise<void>;
  delete(key: string): Promise<void>;
  publicUrl(key: string): string;
  /** First bytes + total size of a stored object (used to verify direct uploads). */
  head(key: string, firstBytes?: number): Promise<{ size: number; head: Buffer } | null>;
  /** Presigned PUT URL (s3 only). */
  presignPut?(key: string, contentType: string, size: number): Promise<{ url: string; headers: Record<string, string> }>;
};

const localDriver: StorageDriver = {
  name: "local",
  async put(key, bytes) {
    const target = resolveUploadPath(key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, bytes, { flag: "wx" });
  },
  async delete(key) {
    await fs.rm(resolveUploadPath(key), { force: true });
  },
  publicUrl(key) {
    return `/uploads/${key}`;
  },
  async head(key, firstBytes = 4096) {
    try {
      const fh = await fs.open(resolveUploadPath(key), "r");
      try {
        const { size } = await fh.stat();
        const buf = Buffer.alloc(Math.min(firstBytes, size));
        await fh.read(buf, 0, buf.length, 0);
        return { size, head: buf };
      } finally {
        await fh.close();
      }
    } catch {
      return null;
    }
  },
};

let s3Client: S3Client | null = null;
function client() {
  const c = env.s3;
  s3Client ??= new S3Client({ region: c.region, endpoint: c.endpoint, credentials: { accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey }, forcePathStyle: true });
  return s3Client;
}

const s3Driver: StorageDriver = {
  name: "s3",
  async put(key, bytes, contentType) {
    await client().send(new PutObjectCommand({ Bucket: env.s3.bucket, Key: key, Body: bytes, ContentType: contentType, CacheControl: "public, max-age=31536000, immutable" }));
  },
  async delete(key) {
    await client().send(new DeleteObjectCommand({ Bucket: env.s3.bucket, Key: key }));
  },
  publicUrl(key) {
    return `${env.s3.publicUrl}/${key}`;
  },
  async head(key, firstBytes = 4096) {
    try {
      const meta = await client().send(new HeadObjectCommand({ Bucket: env.s3.bucket, Key: key }));
      const size = Number(meta.ContentLength ?? 0);
      if (!size) return { size: 0, head: Buffer.alloc(0) };
      const obj = await client().send(new GetObjectCommand({ Bucket: env.s3.bucket, Key: key, Range: `bytes=0-${Math.min(firstBytes, size) - 1}` }));
      const head = Buffer.from((await obj.Body?.transformToByteArray()) ?? []);
      return { size, head };
    } catch {
      return null;
    }
  },
  async presignPut(key, contentType, size) {
    // Only Content-Type and Content-Length are signed: the browser sends exactly these.
    const cmd = new PutObjectCommand({ Bucket: env.s3.bucket, Key: key, ContentType: contentType, ContentLength: size });
    const url = await getSignedUrl(client(), cmd, { expiresIn: 600, signableHeaders: new Set(["content-type", "content-length"]) });
    return { url, headers: { "Content-Type": contentType } };
  },
};

/** The active driver (STORAGE_DRIVER). */
export function storage(): StorageDriver {
  return env.storageDriver === "s3" ? s3Driver : localDriver;
}

/** Driver that holds an existing Media record (a record keeps its provider even if the env changes). */
export function storageFor(provider: string): StorageDriver {
  return provider === "s3" ? s3Driver : localDriver;
}
