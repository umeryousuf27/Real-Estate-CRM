import { meetingInput, rangeInput } from "@/contracts";
import { bookMeeting } from "@/server/application/schedule";
import { ok } from "@/server/domain/result";
import { parseBody, route } from "@/server/http";
import { meetingsBetween } from "@/server/queries";

/** GET /api/v1/meetings?from=&to= — the viewer's meetings starting in [from, to). */
export const GET = route(async ({ req, ctx, deps }) => {
  const p = await parseBody(req, rangeInput);
  return p.ok ? ok(await meetingsBetween(deps, ctx, p.data.from, p.data.to)) : p.res;
});

/** POST /api/v1/meetings — book a site visit or office meeting; returns { meeting, overlaps }. */
export const POST = route(async ({ req, ctx, deps }) => {
  const p = await parseBody(req, meetingInput);
  return p.ok ? bookMeeting(deps, ctx, p.data) : p.res;
});
