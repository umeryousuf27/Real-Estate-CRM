import { bulkMoveInput } from "@/contracts";
import { bulkMoveStage } from "@/server/application/leads";
import { parseBody, route } from "@/server/http";

/** POST /api/v1/leads/bulk/stage {ids, stage} — move several leads at once; one Undo restores them all. */
export const POST = route(async ({ req, ctx, deps }) => {
  const p = await parseBody(req, bulkMoveInput);
  return p.ok ? bulkMoveStage(deps, ctx, p.data.ids, p.data.stage) : p.res;
});
