import { z } from "zod";
import { followUpInput } from "@/contracts";
import { scheduleFollowUp } from "@/server/application/schedule";
import { ok } from "@/server/domain/result";
import { parseBody, route } from "@/server/http";
import { followUpBoard } from "@/server/queries";

const boardQuery = z.object({ bucket: z.enum(["overdue", "today", "upcoming", "done"]).optional() });

/** GET /api/v1/follow-ups?bucket=overdue|today|upcoming|done — one bucket's rows, or the whole board. */
export const GET = route(async ({ req, ctx, deps }) => {
  const p = await parseBody(req, boardQuery);
  if (!p.ok) return p.res;
  const board = await followUpBoard(deps, ctx);
  return ok(p.data.bucket ? board[p.data.bucket] : board);
});

/** POST /api/v1/follow-ups — book a follow-up (a visit or meeting also goes on the calendar). */
export const POST = route(async ({ req, ctx, deps }) => {
  const p = await parseBody(req, followUpInput);
  if (!p.ok) return p.res;
  return scheduleFollowUp(deps, ctx, p.data);
});
