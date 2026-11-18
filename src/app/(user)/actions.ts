"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { runAction, type ActionResult } from "@/lib/actions";
import { enforceRateLimit } from "@/lib/rate-limit";
import { objectId, profileSchema } from "@/lib/validation/schemas";
import { setLike } from "@/services/likes";
import { connectDB } from "@/lib/db/connect";
import { UserModel } from "@/models";
import { logActivity } from "@/services/activity";
import { recordView } from "@/services/catalog";

export async function toggleLikeAction(itemId: string, liked: boolean): Promise<ActionResult<{ liked: boolean; count: number }>> {
  return runAction("toggleLike", async () => {
    const user = await requireUser();
    objectId.parse(itemId);
    await enforceRateLimit("like", user.id, 240, 60);
    const res = await setLike(user.id, itemId, Boolean(liked));
    // Cached screens (My Likes, home rail) must reflect the change on next visit.
    revalidatePath("/likes");
    revalidatePath("/");
    return res;
  });
}

export async function updateProfileAction(input: { name: string; address: string; city?: string }): Promise<ActionResult<{ ok: true }>> {
  return runAction(
    "updateProfile",
    async () => {
      const user = await requireUser();
      const data = profileSchema.parse(input);
      await connectDB();
      // Mobile number is the account identity and cannot be changed here.
      await UserModel.updateOne({ _id: user.id }, { $set: { name: data.name, address: data.address, city: data.city ?? "" } });
      await logActivity({ kind: "USER", id: user.id, name: data.name }, "user.profile", "user", user.id, `${data.name} updated their profile`);
      revalidatePath("/profile");
      return { ok: true as const };
    },
    "Profile updated",
  );
}

export async function recordViewAction(itemId: string) {
  try {
    const user = await requireUser();
    objectId.parse(itemId);
    await recordView(user.id, itemId);
  } catch {
    /* non-critical */
  }
}
