import { fail, ok } from "@/server/domain/result";
import { route } from "@/server/http";
import { leadDetail } from "@/server/queries";

/** GET /api/v1/leads/:id/activity — the lead's timeline, newest first. */
export const GET = route<{ id: string }>(async ({ ctx, deps, params }) => {
  const d = await leadDetail(deps, ctx, params.id);
  return d ? ok(d.activity) : fail("not_found", "That lead doesn't exist or isn't assigned to you");
});
