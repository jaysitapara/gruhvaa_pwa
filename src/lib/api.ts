import "server-only";
import { NextResponse } from "next/server";
import { AuthError, requireAdmin, type CurrentAdmin } from "@/lib/auth/session";
import { toActionError } from "@/lib/actions";

/** Wraps an admin route handler: authenticates, and maps errors to safe JSON responses. */
export function adminRoute<C>(name: string, handler: (req: Request, admin: CurrentAdmin, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C) => {
    try {
      const admin = await requireAdmin();
      return await handler(req, admin, ctx);
    } catch (err) {
      if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
      const e = toActionError(name, err);
      return NextResponse.json({ error: e.error, fieldErrors: e.fieldErrors }, { status: 400 });
    }
  };
}
