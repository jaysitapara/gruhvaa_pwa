import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { ItemModel, LikeModel, ModuleModel, SubmoduleModel } from "@/models";
import { UserFacingError } from "@/lib/actions";
import { escapeRegex } from "@/lib/utils";
import { ITEM_CARD_FIELDS, toItemCards } from "./catalog";
import type { ShortlistStatus } from "@/lib/validation/schemas";
import type { ShortlistEntryDTO } from "@/types/dto";

/**
 * "My Home": a client's likes, grouped room by room (Module = Room).
 * Each entry carries the client's note and the studio's status.
 */
export type RoomShortlist = {
  room: { _id: string; name: string; slug: string; icon: string };
  entries: ShortlistEntryDTO[];
};

export async function roomShortlist(userId: string, opts: { room?: string; q?: string; includeInactive?: boolean } = {}) {
  await connectDB();
  const likes = await LikeModel.find({ user: userId }).sort({ createdAt: -1 }).select("item module submodule note status").lean();
  const roomTotals = new Map<string, number>();
  for (const l of likes) roomTotals.set(String(l.module), (roomTotals.get(String(l.module)) ?? 0) + 1);

  const itemFilter: Record<string, unknown> = { _id: { $in: likes.map((l) => l.item) }, deletedAt: null };
  if (!opts.includeInactive) itemFilter.isActive = true;
  if (opts.room && Types.ObjectId.isValid(opts.room)) itemFilter.module = new Types.ObjectId(opts.room);
  if (opts.q) {
    const re = new RegExp(escapeRegex(opts.q), "i");
    itemFilter.$or = [{ name: re }, { code: re }, { tags: re }];
  }
  const docs = await ItemModel.find(itemFilter).select(ITEM_CARD_FIELDS).lean();
  const likeByItem = new Map(likes.map((l, i) => [String(l.item), { ...l, i }]));
  docs.sort((a, b) => (likeByItem.get(String(a._id))?.i ?? 0) - (likeByItem.get(String(b._id))?.i ?? 0));
  const cards = await toItemCards(docs as never, userId);

  const [rooms, subs] = await Promise.all([
    ModuleModel.find({ _id: { $in: [...roomTotals.keys()] }, deletedAt: null }).sort({ order: 1, name: 1 }).select("name slug icon").lean(),
    SubmoduleModel.find({ _id: { $in: [...new Set(docs.map((d) => String(d.submodule)))] } }).select("materialGuide.shortTag").lean(),
  ]);
  const shortTag = new Map(subs.map((s) => [String(s._id), s.materialGuide?.shortTag ?? ""]));

  const entries: (ShortlistEntryDTO & { roomId: string })[] = cards.map((c, i) => {
    const like = likeByItem.get(c._id)!;
    return {
      ...c,
      liked: true,
      likeId: String(like._id),
      note: like.note ?? "",
      status: (like.status ?? "shortlisted") as ShortlistStatus,
      shortTag: shortTag.get(String(docs[i].submodule)) ?? "",
      roomId: String(docs[i].module),
    };
  });

  const groups: RoomShortlist[] = rooms
    .map((r) => ({
      room: { _id: String(r._id), name: r.name, slug: r.slug, icon: r.icon ?? "LayoutGrid" },
      entries: entries.filter((e) => e.roomId === String(r._id)).map(({ roomId: _r, ...e }) => (void _r, e)),
    }))
    .filter((g) => g.entries.length);

  return {
    groups,
    total: likes.length,
    shown: entries.length,
    rooms: rooms.map((r) => ({ _id: String(r._id), name: r.name, count: roomTotals.get(String(r._id)) ?? 0 })),
  };
}

export async function setShortlistNote(userId: string, itemId: string, note: string) {
  await connectDB();
  const res = await LikeModel.updateOne({ user: userId, item: itemId }, { $set: { note } });
  if (!res.matchedCount) throw new UserFacingError("Save this item to your home first.");
}

export async function setShortlistStatus(likeId: string, status: ShortlistStatus, adminId: string) {
  await connectDB();
  const like = await LikeModel.findByIdAndUpdate(likeId, { $set: { status, statusUpdatedAt: new Date(), statusUpdatedBy: adminId } }, { new: true }).select("user item").lean();
  if (!like) throw new UserFacingError("Shortlist entry not found.");
  return like;
}
