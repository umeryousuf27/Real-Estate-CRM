"use server";
import { revalidatePath } from "next/cache";
import { projectInput } from "@/contracts";
import { parseInput, withViewer, type ActionResult } from "@/server/actions";
import { createProject, updateProject } from "@/server/application/projects";

const done = (res: ActionResult) => {
  if (res.ok) revalidatePath("/projects");
  return res;
};

export async function createProjectAction(input: Record<string, unknown>): Promise<ActionResult> {
  const p = parseInput(projectInput, input);
  if (!p.ok) return p.result;
  return done(await withViewer((ctx, d) => createProject(d, ctx, p.data)));
}

export async function updateProjectAction(id: string, input: Record<string, unknown>): Promise<ActionResult> {
  const p = parseInput(projectInput, input);
  if (!p.ok) return p.result;
  return done(await withViewer((ctx, d) => updateProject(d, ctx, id, p.data)));
}
