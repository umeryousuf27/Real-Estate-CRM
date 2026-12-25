import { leadFilters, leadInput } from "@/contracts";
import { createLead } from "@/server/application/leads";
import { ok } from "@/server/domain/result";
import { parseBody, route } from "@/server/http";
import { leadRows } from "@/server/queries";

/** GET /api/v1/leads?q&stage&projectId&source&qualified&temperature&sort&dir — the lead rows the viewer may see. */
export const GET = route(async ({ req, ctx, deps }) => {
  const p = await parseBody(req, leadFilters);
  return p.ok ? ok(leadRows(deps, ctx, p.data)) : p.res;
});

/** POST /api/v1/leads — create a lead. Agents always own the leads they add. */
export const POST = route(async ({ req, ctx, deps }) => {
  const p = await parseBody(req, leadInput);
  return p.ok ? createLead(deps, ctx, p.data) : p.res;
});
