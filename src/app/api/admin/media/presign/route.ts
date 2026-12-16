import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { storage } from "@/lib/storage";
import { presignSchema, presignUpload } from "@/services/media-upload";

/** Upload mode for the browser: "s3" → presigned direct uploads, "local" → multipart to /upload. */
export const GET = adminRoute("media:mode", async () => NextResponse.json({ mode: storage().name }));

/** Short-lived presigned PUT URL for a direct browser → R2 upload (bypasses Vercel's body limit). */
export const POST = adminRoute("media:presign", async (req, admin) => {
  await enforceRateLimit("media-presign", admin.id, 600, 600);
  const input = presignSchema.parse(await req.json());
  return NextResponse.json(await presignUpload(input));
});
