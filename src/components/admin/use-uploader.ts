"use client";

import { useCallback, useState } from "react";
import type { MediaDTO } from "@/services/media";

export type UploadKind = "branding" | "covers" | "albums" | "items" | "general";

export const ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/gif";
const MAX_BYTES = 15 * 1024 * 1024;

async function json<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Upload failed (${res.status})`);
  return data as T;
}

/** "s3" → presigned direct uploads to R2; "local" → multipart to the app. Asked once per page load. */
let modePromise: Promise<"s3" | "local"> | null = null;
function uploadMode() {
  modePromise ??= fetch("/api/admin/media/presign", { cache: "no-store" })
    .then((r) => json<{ mode: "s3" | "local" }>(r))
    .then((d) => d.mode)
    .catch((e) => {
      modePromise = null;
      throw e;
    });
  return modePromise;
}

async function uploadOne(file: File, kind: UploadKind, moduleId: string | null, replaceId?: string): Promise<MediaDTO> {
  if (!ACCEPT.split(",").includes(file.type)) throw new Error(`${file.name}: unsupported file type`);
  if (file.size > MAX_BYTES) throw new Error(`${file.name}: larger than 15 MB`);

  if ((await uploadMode()) === "s3") {
    // 1) presigned URL  2) browser → R2 directly  3) server verifies and records it
    const ticket = await json<{ url: string; key: string; headers: Record<string, string> }>(
      await fetch("/api/admin/media/presign", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, moduleId, filename: file.name, contentType: file.type, size: file.size }) }),
    );
    const put = await fetch(ticket.url, { method: "PUT", headers: ticket.headers, body: file });
    if (!put.ok) throw new Error(`${file.name}: upload to storage failed (${put.status})`);
    const body = JSON.stringify({ key: ticket.key, kind, moduleId, originalName: file.name });
    return json<MediaDTO>(await fetch(replaceId ? `/api/admin/media/${replaceId}` : "/api/admin/media/complete", { method: replaceId ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body }));
  }

  const fd = new FormData();
  fd.set("file", file);
  fd.set("kind", kind);
  if (moduleId) fd.set("moduleId", moduleId);
  return json<MediaDTO>(await fetch(replaceId ? `/api/admin/media/${replaceId}` : "/api/admin/media/upload", { method: replaceId ? "PUT" : "POST", body: fd }));
}

export function useUploader(kind: UploadKind, moduleId: string | null) {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const upload = useCallback(
    async (files: File[]) => {
      const results: MediaDTO[] = [];
      const errors: string[] = [];
      setProgress({ done: 0, total: files.length });
      const queue = [...files];
      await Promise.all(
        Array.from({ length: Math.min(3, files.length) }, async () => {
          while (queue.length) {
            const f = queue.shift()!;
            try {
              results.push(await uploadOne(f, kind, moduleId));
            } catch (e) {
              errors.push((e as Error).message);
            }
            setProgress((p) => (p ? { ...p, done: p.done + 1 } : p));
          }
        }),
      );
      setProgress(null);
      return { results, errors };
    },
    [kind, moduleId],
  );
  const replace = useCallback((mediaId: string, file: File) => uploadOne(file, kind, moduleId, mediaId), [kind, moduleId]);
  return { upload, replace, progress };
}
