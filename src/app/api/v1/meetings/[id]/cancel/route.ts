import { cancelMeeting } from "@/server/application/schedule";
import { route } from "@/server/http";

/** POST /api/v1/meetings/:id/cancel — cancel it and remove its paired follow-up (undo restores both). */
export const POST = route<{ id: string }>(({ ctx, deps, params }) => cancelMeeting(deps, ctx, params.id));
