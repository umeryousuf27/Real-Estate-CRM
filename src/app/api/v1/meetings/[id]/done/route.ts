import { markMeetingDone } from "@/server/application/schedule";
import { route } from "@/server/http";

/** POST /api/v1/meetings/:id/done — mark it done; a site visit makes the lead hot. */
export const POST = route<{ id: string }>(({ ctx, deps, params }) => markMeetingDone(deps, ctx, params.id));
