import { ok } from "@/server/domain/result";
import { route } from "@/server/http";
import { selectOptions } from "@/server/queries";

/** GET /api/v1/projects — projects and team members for pickers. */
export const GET = route(({ ctx, deps }) => ok(selectOptions(deps, ctx)));
