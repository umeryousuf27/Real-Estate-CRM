import { noteInput } from "@/contracts";
import { addNote } from "@/server/application/leads";
import { fail, ok } from "@/server/domain/result";
import { parseBody, route } from "@/server/http";
import { leadDetail } from "@/server/queries";

type P = { id: string };

/** GET /api/v1/leads/:id/notes — newest first. */
export const GET = route<P>(async ({ ctx, deps, params }) => {
  const d = await leadDetail(deps, ctx, params.id);
  return d ? ok(d.notes) : fail("not_found", "That lead doesn't exist or isn't assigned to you");
});

/** POST /api/v1/leads/:id/notes {body} */
export const POST = route<P>(async ({ req, ctx, deps, params }) => {
  const p = await parseBody(req, noteInput);
  return p.ok ? addNote(deps, ctx, params.id, p.data.body) : p.res;
});
