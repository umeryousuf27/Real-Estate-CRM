import type { Lead } from "../domain/types";
import { fail, type Result, ok } from "../domain/result";
import type { Ctx, Deps } from "./ports";

/** Agents see only the leads assigned to them; owners and managers see the whole agency. */
export const canSeeLead = (ctx: Ctx, lead: Pick<Lead, "agencyId" | "assignedTo">) =>
  lead.agencyId === ctx.agencyId && (ctx.role !== "agent" || lead.assignedTo === ctx.userId);

/** Owners and managers get the admin/analytics area; agents do not. */
export const isManager = (ctx: Ctx) => ctx.role !== "agent";

export async function visibleLeads(deps: Deps, ctx: Ctx): Promise<Lead[]> {
  return (await deps.db.list("leads", ctx.agencyId)).filter((l) => canSeeLead(ctx, l));
}

export async function loadLead(deps: Deps, ctx: Ctx, id: string): Promise<Result<Lead>> {
  const lead = await deps.db.get("leads", id);
  if (!lead || !canSeeLead(ctx, lead)) return fail("not_found", "That lead doesn't exist or isn't assigned to you");
  return ok(lead);
}
