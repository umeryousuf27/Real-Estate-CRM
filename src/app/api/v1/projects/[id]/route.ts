import { projectInput } from "@/contracts";
import { updateProject } from "@/server/application/projects";
import { parseBody, route } from "@/server/http";

type P = { id: string };

/** PATCH /api/v1/projects/:id — edit a project's name, units and team (owners and managers). */
export const PATCH = route<P>(async ({ req, ctx, deps, params }) => {
  const p = await parseBody(req, projectInput);
  return p.ok ? updateProject(deps, ctx, params.id, p.data) : p.res;
});
