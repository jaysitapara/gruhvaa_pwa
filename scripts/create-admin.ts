/**
 * Creates (or resets the password of) an admin account.
 *   npm run seed:admin
 * Reads ADMIN_SEED_NAME / ADMIN_SEED_EMAIL / ADMIN_SEED_PASSWORD from .env.local.
 */
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { AdminModel } from "@/models";
import { adminPasswordSchema } from "@/lib/validation/schemas";

async function main() {
  const name = process.env.ADMIN_SEED_NAME || "Studio Admin";
  const email = (process.env.ADMIN_SEED_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_SEED_PASSWORD || "";
  if (!email || !password) throw new Error("Set ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD in .env.local");
  const check = adminPasswordSchema.safeParse({ current: "x", next: password, confirm: password });
  if (!check.success) throw new Error(`Weak password: ${check.error.issues[0].message}`);
  await connectDB();
  const passwordHash = await bcrypt.hash(password, 12);
  const res = await AdminModel.findOneAndUpdate(
    { email },
    { $set: { name, passwordHash, isActive: true, failedLogins: 0, lockedUntil: null, passwordChangedAt: new Date() } },
    { upsert: true, new: true },
  );
  console.log(`Admin ready: ${res.email}. Remove ADMIN_SEED_PASSWORD from your env file now.`);
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
