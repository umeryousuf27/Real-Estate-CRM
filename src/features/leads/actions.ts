"use server";
import { revalidatePath } from "next/cache";
import { bulkMoveInput, leadInput, moveStageInput } from "@/contracts";
import { parseInput, withViewer, type ActionResult } from "@/server/actions";
import { bulkMoveStage, createLead, deleteLead, markVisitDone, moveLeadStage } from "@/server/application/leads";

const done = (res: ActionResult) => {
  if (res.ok) revalidatePath("/leads");
  return res;
};

export async function moveStageAction(id: string, stage: string): Promise<ActionResult> {
  const p = parseInput(moveStageInput, { stage });
  if (!p.ok) return p.result;
  return done(await withViewer((ctx, d) => moveLeadStage(d, ctx, id, p.data.stage)));
}

export async function bulkMoveAction(ids: string[], stage: string): Promise<ActionResult> {
  const p = parseInput(bulkMoveInput, { ids, stage });
  if (!p.ok) return p.result;
  return done(await withViewer((ctx, d) => bulkMoveStage(d, ctx, p.data.ids, p.data.stage)));
}

export async function markVisitDoneAction(id: string): Promise<ActionResult> {
  return done(await withViewer((ctx, d) => markVisitDone(d, ctx, id)));
}

export async function deleteLeadAction(id: string): Promise<ActionResult> {
  const res = await withViewer((ctx, d) => deleteLead(d, ctx, id));
  // Its follow-ups go too, so the sidebar's overdue badge and every list can change.
  if (res.ok) revalidatePath("/", "layout");
  return res;
}

export async function createLeadAction(input: Record<string, unknown>): Promise<ActionResult> {
  const p = parseInput(leadInput, input);
  if (!p.ok) return p.result;
  return done(await withViewer((ctx, d) => createLead(d, ctx, p.data)));
}
