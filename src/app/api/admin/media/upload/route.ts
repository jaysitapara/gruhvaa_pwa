import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/api";
import { UserFacingError } from "@/lib/actions";
import { createMediaRecord, resolveFolder, storeLocalFile, uploadKindSchema } from "@/services/media-upload";
import { toMediaDTO } from "@/services/media";
import { enforceRateLimit } from "@/lib/rate-limit";
import { logActivity, adminActor } from "@/services/activity";

/**
 * Multipart upload through the app (local driver; also works with s3 for small files).
 * With STORAGE_DRIVER=s3 the admin UI uses presigned direct uploads instead (Vercel body limit).
 */
export const POST = adminRoute("media:upload", async (req, admin) => {
  await enforceRateLimit("media-upload", admin.id, 600, 600);
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new UserFacingError("No file received.");
  const kind = uploadKindSchema.parse(form.get("kind"));
  const moduleId = (form.get("moduleId") as string | null) || null;
  const { folder, module } = await resolveFolder(kind, moduleId);
  const stored = await storeLocalFile(file, folder);
  const doc = await createMediaRecord(stored, module, admin.id);
  await logActivity(adminActor(admin), "media.upload", "media", doc._id, `Uploaded ${stored.originalName}`);
  return NextResponse.json(toMediaDTO(doc as never));
});
