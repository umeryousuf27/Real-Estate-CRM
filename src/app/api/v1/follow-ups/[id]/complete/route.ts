import { completeFollowUpInput } from "@/contracts";
import { completeFollowUp } from "@/server/application/schedule";
import { parseBody, route } from "@/server/http";

/** POST /api/v1/follow-ups/:id/complete — record the outcome and optionally book the next follow-up. */
export const POST = route<{ id: string }>(async ({ req, ctx, deps, params }) => {
  const p = await parseBody(req, completeFollowUpInput);
  if (!p.ok) return p.res;
  return completeFollowUp(deps, ctx, params.id, p.data);
});
