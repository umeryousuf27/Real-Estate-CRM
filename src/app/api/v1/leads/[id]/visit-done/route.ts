import { markVisitDone } from "@/server/application/leads";
import { route } from "@/server/http";

/** POST /api/v1/leads/:id/visit-done — the site visit happened: the lead is hot from now on. */
export const POST = route<{ id: string }>(({ ctx, deps, params }) => markVisitDone(deps, ctx, params.id));
