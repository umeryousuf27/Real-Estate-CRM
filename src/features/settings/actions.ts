"use server";
import { revalidatePath } from "next/cache";
import { agencyInput, profileInput } from "@/contracts";
import { parseInput, withViewer, type ActionResult } from "@/server/actions";
import { updateAgency, updateProfile } from "@/server/application/settings";

// Name/agency changes show in the sidebar and page headers, so refresh the whole layout.
const done = (res: ActionResult) => {
  if (res.ok) revalidatePath("/", "layout");
  return res;
};

export async function updateProfileAction(input: Record<string, unknown>): Promise<ActionResult> {
  const p = parseInput(profileInput, input);
  if (!p.ok) return p.result;
  return done(await withViewer((ctx, d) => updateProfile(d, ctx, p.data)));
}

export async function updateAgencyAction(input: Record<string, unknown>): Promise<ActionResult> {
  const p = parseInput(agencyInput, input);
  if (!p.ok) return p.result;
  return done(await withViewer((ctx, d) => updateAgency(d, ctx, p.data)));
}
