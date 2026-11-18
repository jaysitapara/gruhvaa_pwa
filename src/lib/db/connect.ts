import "server-only";
import mongoose from "mongoose";
import { env } from "@/config/env";

type Cache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };

const globalForMongoose = globalThis as unknown as { __gruhvaaMongoose?: Cache };
const cache: Cache = globalForMongoose.__gruhvaaMongoose ?? { conn: null, promise: null };
globalForMongoose.__gruhvaaMongoose = cache;

mongoose.set("strictQuery", true);

/**
 * Reuses a single connection across hot reloads and serverless invocations.
 */
export async function connectDB(): Promise<typeof mongoose> {
  if (cache.conn && mongoose.connection.readyState === 1) return cache.conn;
  if (!cache.promise) {
    cache.promise = mongoose
      .connect(env.mongoUri, {
        dbName: env.mongoDb,
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 10_000,
        bufferCommands: false,
      })
      .catch((err) => {
        cache.promise = null;
        throw err;
      });
  }
  cache.conn = await cache.promise;
  return cache.conn;
}

export function isDbConfigured() {
  return Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim());
}
