import { leadInput } from "@/contracts";
import { deleteLead, updateLead } from "@/server/application/leads";
import { fail, ok } from "@/server/domain/result";
import { parseBody, route } from "@/server/http";
import { leadDetail } from "@/server/queries";

type P = { id: string };
const NOT_FOUND = "That lead doesn't exist or isn't assigned to you";

/** GET /api/v1/leads/:id — the lead with its follow-ups, meetings, notes, activity and next follow-up. */
export const GET = route<P>(async ({ ctx, deps, params }) => {
  const d = await leadDetail(deps, ctx, params.id);
  return d ? ok(d) : fail("not_found", NOT_FOUND);
});

/** PATCH /api/v1/leads/:id — replace the lead's details (leadInput). */
export const PATCH = route<P>(async ({ req, ctx, deps, params }) => {
  const p = await parseBody(req, leadInput);
  return p.ok ? updateLead(deps, ctx, params.id, p.data) : p.res;
});

/** DELETE /api/v1/leads/:id — owners and managers; removes its follow-ups, meetings, notes and activity. Undoable. */
export const DELETE = route<P>(({ ctx, deps, params }) => deleteLead(deps, ctx, params.id));
