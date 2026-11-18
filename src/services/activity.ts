import "server-only";
import type { Types } from "mongoose";
import { ActivityLogModel } from "@/models";
import { logger } from "@/lib/logger";

type Actor = { kind: "ADMIN" | "USER" | "SYSTEM"; id?: string | Types.ObjectId | null; name?: string };

export async function logActivity(
  actor: Actor,
  action: string,
  entity: string,
  entityId: string | Types.ObjectId | null | undefined,
  summary: string,
  meta?: Record<string, unknown>,
) {
  try {
    await ActivityLogModel.create({
      actorKind: actor.kind,
      actor: actor.id ?? null,
      actorName: actor.name ?? "",
      action,
      entity,
      entityId: entityId ?? null,
      summary,
      meta,
    });
  } catch (err) {
    // Activity logging must never break the primary operation.
    logger.warn("activity", err);
  }
}

export const adminActor = (a: { id: string; name: string }): Actor => ({ kind: "ADMIN", id: a.id, name: a.name });
