import type { ProjectInput } from "@/contracts";
import { fail, ok, type Result } from "../domain/result";
import type { Project } from "../domain/types";
import type { Changed } from "./leads";
import type { Ctx, Deps } from "./ports";

// Owners and managers manage projects; agents only view them (matches the RLS plan).
const canManage = (ctx: Ctx) => ctx.role !== "agent";

const cleanMembers = async (deps: Deps, ctx: Ctx, ids: string[]): Promise<string[]> => {
  const inAgency = new Set((await deps.db.list("users", ctx.agencyId)).map((u) => u.id));
  return [...new Set(ids)].filter((id) => inAgency.has(id));
};

const nameTaken = async (deps: Deps, ctx: Ctx, name: string, exceptId?: string) =>
  (await deps.db.list("projects", ctx.agencyId)).some((p) => p.id !== exceptId && p.name.toLowerCase() === name.toLowerCase());

export async function createProject(deps: Deps, ctx: Ctx, input: ProjectInput): Promise<Result<Changed<Project>>> {
  if (!canManage(ctx)) return fail("forbidden", "Only owners and managers can add projects");
  const name = input.name.trim();
  if (await nameTaken(deps, ctx, name)) return fail("conflict", "A project with this name already exists", { name: "A project with this name already exists" });
  const project: Project = {
    id: deps.db.newId(),
    agencyId: ctx.agencyId,
    name,
    unitsTotal: input.unitsTotal,
    unitsAvailable: input.unitsAvailable,
    memberIds: await cleanMembers(deps, ctx, input.memberIds),
  };
  return ok(await deps.db.transaction(ctx.agencyId, (tx) => (tx.put("projects", project), project)));
}

export async function updateProject(deps: Deps, ctx: Ctx, id: string, input: ProjectInput): Promise<Result<Changed<Project>>> {
  if (!canManage(ctx)) return fail("forbidden", "Only owners and managers can edit projects");
  const existing = await deps.db.get("projects", id);
  if (!existing || existing.agencyId !== ctx.agencyId) return fail("not_found", "That project doesn't exist");
  const name = input.name.trim();
  if (await nameTaken(deps, ctx, name, id)) return fail("conflict", "A project with this name already exists", { name: "A project with this name already exists" });
  const project: Project = { ...existing, name, unitsTotal: input.unitsTotal, unitsAvailable: input.unitsAvailable, memberIds: await cleanMembers(deps, ctx, input.memberIds) };
  return ok(await deps.db.transaction(ctx.agencyId, (tx) => (tx.put("projects", project), project)));
}
