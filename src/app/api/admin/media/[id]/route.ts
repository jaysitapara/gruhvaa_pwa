import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/api";
import { UserFacingError } from "@/lib/actions";
import { objectId } from "@/lib/validation/schemas";
import { findReferences, replaceMediaFile, toMediaDTO } from "@/services/media";
import { completeSchema, resolveFolder, storeLocalFile, uploadKindSchema, verifyDirectUpload } from "@/services/media-upload";
import { logActivity, adminActor } from "@/services/activity";

type Ctx = { params: Promise<{ id: string }> };

/** Where is this image used? */
export const GET = adminRoute<Ctx>("media:usage", async (_req, _admin, ctx) => {
  const id = objectId.parse((await ctx.params).id);
  return NextResponse.json(await findReferences(id));
});

/**
 * Replace the file behind a Media record (all references update automatically).
 * JSON {key, kind, moduleId, originalName} after a direct R2 upload, or multipart {file, kind, moduleId} locally.
 */
export const PUT = adminRoute<Ctx>("media:replace", async (req, admin, ctx) => {
  const id = objectId.parse((await ctx.params).id);
  let next;
  if ((req.headers.get("content-type") ?? "").includes("application/json")) {
    next = (await verifyDirectUpload(completeSchema.parse(await req.json()))).stored;
  } else {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new UserFacingError("No file received.");
    const { folder } = await resolveFolder(uploadKindSchema.parse(form.get("kind")), (form.get("moduleId") as string | null) || null);
    next = await storeLocalFile(file, folder);
  }
  const media = await replaceMediaFile(id, next);
  await logActivity(adminActor(admin), "media.replace", "media", id, `Replaced image with ${next.originalName}`);
  return NextResponse.json(toMediaDTO(media.toObject() as never));
});
