import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { completeSchema, createMediaRecord, verifyDirectUpload } from "@/services/media-upload";
import { toMediaDTO } from "@/services/media";
import { logActivity, adminActor } from "@/services/activity";

/** Registers a direct upload after verifying the stored object really is an image ≤15 MB. */
export const POST = adminRoute("media:complete", async (req, admin) => {
  await enforceRateLimit("media-complete", admin.id, 600, 600);
  const input = completeSchema.parse(await req.json());
  const { stored, module } = await verifyDirectUpload(input);
  const doc = await createMediaRecord(stored, module, admin.id);
  await logActivity(adminActor(admin), "media.upload", "media", doc._id, `Uploaded ${stored.originalName}`);
  return NextResponse.json(toMediaDTO(doc as never));
});
