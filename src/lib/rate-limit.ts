import "server-only";
import { connectDB } from "@/lib/db/connect";
import { RateLimitModel } from "@/models";

/**
 * Fixed-window rate limiter backed by MongoDB so limits hold across
 * serverless instances. Expired windows are removed by a TTL index.
 */
export async function rateLimit(name: string, id: string, limit: number, windowSeconds: number) {
  await connectDB();
  const windowMs = windowSeconds * 1000;
  const windowStart = Math.floor(Date.now() / windowMs) * windowMs;
  const key = `${name}:${id}:${windowStart}`;
  const doc = await RateLimitModel.findOneAndUpdate(
    { key },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(windowStart + windowMs) } },
    { upsert: true, new: true },
  ).lean();
  const count = doc?.count ?? 1;
  return {
    ok: count <= limit,
    remaining: Math.max(0, limit - count),
    retryAfterSeconds: Math.ceil((windowStart + windowMs - Date.now()) / 1000),
  };
}

export class RateLimitError extends Error {
  constructor(public retryAfterSeconds: number) {
    super(`Too many attempts. Please try again in ${Math.ceil(retryAfterSeconds / 60)} minute(s).`);
  }
}

export async function enforceRateLimit(name: string, id: string, limit: number, windowSeconds: number) {
  const r = await rateLimit(name, id, limit, windowSeconds);
  if (!r.ok) throw new RateLimitError(r.retryAfterSeconds);
}
