import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { ItemModel, LikeModel, ModuleModel, SubmoduleModel } from "@/models";
import { isDuplicateKeyError, UserFacingError } from "@/lib/actions";
import { escapeRegex } from "@/lib/utils";
import { toItemCards } from "./catalog";
import type { ItemCardDTO } from "@/types/dto";

/**
 * Idempotent like/unlike. The unique {user,item} index guarantees no duplicates even
 * under concurrent taps from multiple devices.
 */
export async function setLike(userId: string, itemId: string, liked: boolean) {
  await connectDB();
  const item = await ItemModel.findOne({ _id: itemId, isActive: true, deletedAt: null }).select("module submodule").lean();
  if (!item) throw new UserFacingError("This item is no longer available.");
  if (liked) {
    const mod = await ModuleModel.findById(item.module).select("settings.allowLikes").lean();
    if (mod?.settings?.allowLikes === false) throw new UserFacingError("Likes are disabled for this library.");
    try {
      await LikeModel.create({ user: userId, item: item._id, module: item.module, submodule: item.submodule });
      await ItemModel.updateOne({ _id: item._id }, { $inc: { likeCount: 1 } });
    } catch (err) {
      if (!isDuplicateKeyError(err)) throw err; // already liked → no-op
    }
  } else {
    const res = await LikeModel.deleteOne({ user: userId, item: item._id });
    if (res.deletedCount) await ItemModel.updateOne({ _id: item._id, likeCount: { $gt: 0 } }, { $inc: { likeCount: -1 } });
  }
  const count = await LikeModel.countDocuments({ user: userId });
  return { liked, count };
}

export async function likeCount(userId: string) {
  await connectDB();
  return LikeModel.countDocuments({ user: userId });
}

export type LikeGroup = {
  module: { _id: string; name: string; slug: string };
  total: number;
  submodules: { _id: string; name: string; slug: string; items: ItemCardDTO[] }[];
};

/** Liked items grouped Module → Submodule, with optional module filter and search. */
export async function groupedLikes(userId: string, opts: { module?: string; q?: string } = {}) {
  await connectDB();
  const likes = await LikeModel.find({ user: userId }).sort({ createdAt: -1 }).select("item module submodule").lean();
  const moduleTotals = new Map<string, number>();
  for (const l of likes) moduleTotals.set(String(l.module), (moduleTotals.get(String(l.module)) ?? 0) + 1);

  const itemFilter: Record<string, unknown> = { _id: { $in: likes.map((l) => l.item) }, deletedAt: null, isActive: true };
  if (opts.module && Types.ObjectId.isValid(opts.module)) itemFilter.module = new Types.ObjectId(opts.module);
  if (opts.q) {
    const re = new RegExp(escapeRegex(opts.q), "i");
    itemFilter.$or = [{ name: re }, { code: re }, { tags: re }];
  }
  const docs = await ItemModel.find(itemFilter).select("name code images attributes module submodule").lean();
  const order = new Map(likes.map((l, i) => [String(l.item), i]));
  docs.sort((a, b) => (order.get(String(a._id)) ?? 0) - (order.get(String(b._id)) ?? 0));
  const cards = await toItemCards(docs as never, userId);

  const [mods, subs] = await Promise.all([
    ModuleModel.find({ _id: { $in: [...moduleTotals.keys()] }, deletedAt: null }).sort({ order: 1, name: 1 }).select("name slug").lean(),
    SubmoduleModel.find({ _id: { $in: [...new Set(docs.map((d) => String(d.submodule)))] } }).sort({ order: 1, name: 1 }).select("name slug module").lean(),
  ]);

  const groups: LikeGroup[] = [];
  for (const m of mods) {
    const modCards = cards.filter((_, i) => String(docs[i].module) === String(m._id));
    if (!modCards.length) continue;
    const subGroups = subs
      .filter((s) => String(s.module) === String(m._id))
      .map((s) => ({
        _id: String(s._id),
        name: s.name,
        slug: s.slug,
        items: cards.filter((_, i) => String(docs[i].submodule) === String(s._id)),
      }))
      .filter((g) => g.items.length);
    groups.push({ module: { _id: String(m._id), name: m.name, slug: m.slug }, total: modCards.length, submodules: subGroups });
  }
  return {
    groups,
    total: likes.length,
    shown: cards.length,
    modules: mods.map((m) => ({ _id: String(m._id), name: m.name, count: moduleTotals.get(String(m._id)) ?? 0 })),
  };
}
