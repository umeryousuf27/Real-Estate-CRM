import { markFollowUpDone } from "@/server/application/schedule";
import { route } from "@/server/http";

/** POST /api/v1/follow-ups/:id/done — quick done, no outcome. */
export const POST = route<{ id: string }>(({ ctx, deps, params }) => markFollowUpDone(deps, ctx, params.id));
