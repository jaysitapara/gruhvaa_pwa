"use client";

import { useCallback, useState } from "react";
import type { MediaDTO } from "@/services/media";

export type UploadKind = "branding" | "covers" | "albums" | "items" | "general";

export const ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/gif";
const MAX_BYTES = 15 * 1024 * 1024;

async function uploadOne(file: File, kind: UploadKind, moduleId: string | null, replaceId?: string): Promise<MediaDTO> {
  if (!ACCEPT.split(",").includes(file.type)) throw new Error(`${file.name}: unsupported file type`);
  if (file.size > MAX_BYTES) throw new Error(`${file.name}: larger than 15 MB`);
  const fd = new FormData();
  fd.set("file", file);
  fd.set("kind", kind);
  if (moduleId) fd.set("moduleId", moduleId);
  const res = await fetch(replaceId ? `/api/admin/media/${replaceId}` : "/api/admin/media/upload", { method: replaceId ? "PUT" : "POST", body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Upload failed (${res.status})`);
  return data as MediaDTO;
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
