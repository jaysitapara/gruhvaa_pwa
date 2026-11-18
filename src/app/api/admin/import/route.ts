import { NextResponse } from "next/server";
import { z } from "zod";
import { adminRoute } from "@/lib/api";
import { analyzeImport, commitImport } from "@/services/import";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 300;

const body = z.object({
  action: z.enum(["preview", "commit"]),
  mode: z.enum(["skip-existing", "update-existing"]).default("skip-existing"),
  files: z.array(z.object({ name: z.string().min(1).max(200), content: z.string().max(10 * 1024 * 1024) })).min(1).max(30),
});

/** Preview (read-only diff) or commit an import. The plan is always recomputed server-side. */
export const POST = adminRoute("import", async (req, admin) => {
  const { action, mode, files } = body.parse(await req.json());
  if (action === "preview") {
    const { normalized, ...preview } = await analyzeImport(files, mode);
    void normalized;
    return NextResponse.json(preview);
  }
  await enforceRateLimit("import", admin.id, 20, 3600);
  return NextResponse.json(await commitImport(files, mode, admin));
});
