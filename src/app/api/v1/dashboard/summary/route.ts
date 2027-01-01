import { ok } from "@/server/domain/result";
import { route } from "@/server/http";
import { dashboardSummary } from "@/server/queries";

/** GET /api/v1/dashboard/summary — today's figures, stage counts, today's follow-ups and recent activity. Agents get only their own leads. */
export const GET = route(async ({ ctx, deps }) => ok(await dashboardSummary(deps, ctx)));
