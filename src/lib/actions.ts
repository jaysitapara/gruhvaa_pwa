import "server-only";
import { z } from "zod";
import { AuthError } from "@/lib/auth/errors";
import { RateLimitError } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

export class UserFacingError extends Error {}

/** Wraps a server action body with uniform error handling. Never leaks internals. */
export async function runAction<T>(name: string, fn: () => Promise<T>, message?: string): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    return { ok: true, data, message };
  } catch (err) {
    return toActionError(name, err);
  }
}

export function toActionError(name: string, err: unknown): { ok: false; error: string; fieldErrors?: Record<string, string[]> } {
  if (err instanceof z.ZodError) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of err.issues) {
      const key = issue.path.join(".") || "_";
      (fieldErrors[key] ??= []).push(issue.message);
    }
    return { ok: false, error: err.issues[0]?.message ?? "Invalid input", fieldErrors };
  }
  if (err instanceof AuthError) return { ok: false, error: err.message };
  if (err instanceof RateLimitError) return { ok: false, error: err.message };
  if (err instanceof UserFacingError) return { ok: false, error: err.message };
  if (isDuplicateKeyError(err)) {
    const field = Object.keys((err as { keyPattern?: Record<string, unknown> }).keyPattern ?? {}).join(", ");
    return { ok: false, error: `A record with the same ${field || "value"} already exists.` };
  }
  logger.error(`action:${name}`, err);
  return { ok: false, error: "Something went wrong. Please try again." };
}

export function isDuplicateKeyError(err: unknown) {
  return typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;
}
