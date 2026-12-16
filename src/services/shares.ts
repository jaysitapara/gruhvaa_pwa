import "server-only";
import { connectDB } from "@/lib/db/connect";
import { SelectionShareModel, UserModel } from "@/models";
import { generateToken, hashToken } from "@/lib/auth/tokens";
import { env } from "@/config/env";
import { UserFacingError } from "@/lib/actions";

/** Public, token-based links to a client's "My Home Selection" PDF. Only the hash is stored. */
export const SHARE_DAYS = 90;

export async function createShareLink(userId: string, origin?: string) {
  await connectDB();
  const token = generateToken();
  await SelectionShareModel.create({ tokenHash: await hashToken(token), user: userId, expiresAt: new Date(Date.now() + SHARE_DAYS * 86_400_000) });
  return `${(origin || env.appUrl).replace(/\/$/, "")}/share/${token}`;
}

/** Returns the owner of a live link, or null if unknown, expired or revoked. Counts the view. */
export async function resolveShareToken(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  await connectDB();
  const share = await SelectionShareModel.findOneAndUpdate(
    { tokenHash: await hashToken(token), revokedAt: null, expiresAt: { $gt: new Date() } },
    { $inc: { views: 1 }, $set: { lastViewedAt: new Date() } },
    { new: true },
  ).lean();
  if (!share) return null;
  const user = await UserModel.findOne({ _id: share.user, isActive: true }).select("name mobile city").lean();
  return user ? { userId: String(user._id), name: user.name, mobile: user.mobile, city: user.city ?? "" } : null;
}

export async function listShares(userId: string) {
  await connectDB();
  const docs = await SelectionShareModel.find({ user: userId }).sort({ createdAt: -1 }).limit(20).lean();
  return docs.map((d) => ({
    _id: String(d._id),
    createdAt: new Date(d.createdAt).toISOString(),
    expiresAt: new Date(d.expiresAt).toISOString(),
    revokedAt: d.revokedAt ? new Date(d.revokedAt).toISOString() : null,
    views: d.views ?? 0,
    live: !d.revokedAt && new Date(d.expiresAt) > new Date(),
  }));
}

export async function revokeShare(shareId: string, adminId: string) {
  await connectDB();
  const res = await SelectionShareModel.updateOne({ _id: shareId, revokedAt: null }, { $set: { revokedAt: new Date(), revokedBy: adminId } });
  if (!res.matchedCount) throw new UserFacingError("Link not found or already revoked.");
}
