"use server";
import { revalidatePath } from "next/cache";
import { completeFollowUpInput, followUpInput } from "@/contracts";
import { completeFollowUp, scheduleFollowUp } from "@/server/application/schedule";
import { parseInput, withViewer, type ActionResult } from "@/server/actions";

// A follow-up shows on the dashboard, lead page, calendar and the sidebar's overdue count, so refresh them all.
const refresh = () => revalidatePath("/", "layout");

export async function completeFollowUpAction(id: string, raw: unknown): Promise<ActionResult> {
  const p = parseInput(completeFollowUpInput, raw);
  if (!p.ok) return p.result;
  const res = await withViewer((ctx, d) => completeFollowUp(d, ctx, id, p.data));
  if (res.ok) refresh();
  return res;
}

export async function scheduleFollowUpAction(raw: unknown): Promise<ActionResult> {
  const p = parseInput(followUpInput, raw);
  if (!p.ok) return p.result;
  const res = await withViewer((ctx, d) => scheduleFollowUp(d, ctx, p.data));
  if (res.ok) refresh();
  return res;
}
