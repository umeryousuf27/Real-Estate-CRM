import { projectInput } from "@/contracts";
import { createProject } from "@/server/application/projects";
import { ok } from "@/server/domain/result";
import { parseBody, route } from "@/server/http";
import { selectOptions } from "@/server/queries";

/** GET /api/v1/projects — projects and team members for pickers. */
export const GET = route(async ({ ctx, deps }) => ok(await selectOptions(deps, ctx)));

/** POST /api/v1/projects — add a project with its inventory and team (owners and managers). */
export const POST = route(async ({ req, ctx, deps }) => {
  const p = await parseBody(req, projectInput);
  return p.ok ? createProject(deps, ctx, p.data) : p.res;
});
