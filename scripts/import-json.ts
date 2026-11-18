/**
 * Bulk-imports a folder (or files) of Gruhvaa JSON into MongoDB using the same
 * validated, duplicate-safe pipeline as Admin → JSON Import.
 *   npm run import:json -- ./JSON-data            (preview only)
 *   npm run import:json -- ./JSON-data --commit   (write; skip existing)
 *   npm run import:json -- ./JSON-data --commit --update
 */
import path from "node:path";
import { promises as fs } from "node:fs";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { AdminModel } from "@/models";
import { analyzeImport, commitImport } from "@/services/import";

async function main() {
  const args = process.argv.slice(2);
  const commit = args.includes("--commit");
  const mode = args.includes("--update") ? "update-existing" : "skip-existing";
  const targets = args.filter((a) => !a.startsWith("--"));
  if (!targets.length) throw new Error("Usage: npm run import:json -- <folder|file...> [--commit] [--update]");
  const files: { name: string; content: string }[] = [];
  for (const t of targets) {
    const stat = await fs.stat(t);
    const list = stat.isDirectory() ? (await fs.readdir(t)).filter((f) => f.endsWith(".json")).map((f) => path.join(t, f)) : [t];
    for (const f of list) files.push({ name: path.basename(f), content: await fs.readFile(f, "utf8") });
  }
  await connectDB();
  if (!commit) {
    const p = await analyzeImport(files, mode);
    console.log(JSON.stringify(p.stats, null, 2));
    for (const i of p.issues) console.log(`[${i.level}] ${i.path} ${i.message}`);
    console.log("\nPreview only. Re-run with --commit to write.");
    return;
  }
  const admin = await AdminModel.findOne({ isActive: true }).sort({ createdAt: 1 }).lean();
  if (!admin) throw new Error("Create an admin first (npm run seed:admin).");
  const r = await commitImport(files, mode, { id: String(admin._id), name: `${admin.name} (CLI)` });
  console.log(`Import ${r.status}`);
  console.log(JSON.stringify(r.stats, null, 2));
  for (const i of r.issues.filter((x) => x.level !== "info")) console.log(`[${i.level}] ${i.path} ${i.message}`);
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
