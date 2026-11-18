import "server-only";
import path from "node:path";

/**
 * Local image storage. Files live in <project>/uploads (or UPLOAD_DIR) and are served by
 * the /uploads/[...path] route — Next.js does not serve files added to /public after build.
 * Use a server with a persistent disk (VPS, Docker volume, Render/Railway disk). Serverless
 * platforms such as Vercel have ephemeral disks and will lose uploads.
 */
export const ALLOWED_FORMATS = ["jpg", "png", "webp", "avif", "gif"] as const;
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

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
