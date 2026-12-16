import { z } from "zod";
import { objectId } from "./schemas";

/* Validation for admin-only actions added with the room-by-room release. */
export const revokeShareSchema = z.object({ shareId: objectId });
