import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/api";
import { UserFacingError } from "@/lib/actions";
import { createMediaRecord, resolveFolder, storeLocalFile, uploadKindSchema } from "@/services/media-upload";
import { toMediaDTO } from "@/services/media";
import { enforceRateLimit } from "@/lib/rate-limit";
import { logActivity, adminActor } from "@/services/activity";

/** Uploads one image to local storage (uploads/gruhvaa/modules/<module>/<kind>/). */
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
