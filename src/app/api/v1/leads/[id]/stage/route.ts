import { moveStageInput } from "@/contracts";
import { moveLeadStage } from "@/server/application/leads";
import { parseBody, route } from "@/server/http";

/** POST /api/v1/leads/:id/stage {stage} — move one lead along the pipeline. */
export const POST = route<{ id: string }>(async ({ req, ctx, deps, params }) => {
  const p = await parseBody(req, moveStageInput);
  return p.ok ? moveLeadStage(deps, ctx, params.id, p.data.stage) : p.res;
});
