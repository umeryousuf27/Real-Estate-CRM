"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { parseInput, withViewer, type ActionResult } from "@/server/actions";
import { markFollowUpDone } from "@/server/application/schedule";

/** Quick done from the dashboard's follow-up list. Refreshes every screen: the follow-up shows on several, and in the sidebar count. */
export async function markFollowUpDoneAction(id: string): Promise<ActionResult> {
  const p = parseInput(z.string().min(1), id);
  if (!p.ok) return p.result;
  const res = await withViewer((ctx, d) => markFollowUpDone(d, ctx, p.data));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
