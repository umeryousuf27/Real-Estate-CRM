import { undoChange } from "@/server/application/auth";
import { route } from "@/server/http";

/** POST /api/v1/undo/:id — reverse a change within 2 minutes of making it. */
export const POST = route<{ id: string }>(({ ctx, deps, params }) => undoChange(deps, ctx, params.id));
