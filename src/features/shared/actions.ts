"use server";
import { revalidatePath } from "next/cache";
import { undoChange } from "@/server/application/auth";
import { withViewer, type ActionResult } from "@/server/actions";

/** Undo any change by its undo id (from the toast). Refreshes every screen, since a change can touch several. */
export async function undoAction(undoId: string): Promise<ActionResult> {
  const res = await withViewer((ctx, d) => undoChange(d, ctx, undoId));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
