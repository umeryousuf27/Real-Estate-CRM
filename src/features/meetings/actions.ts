"use server";
import { revalidatePath } from "next/cache";
import { meetingInput } from "@/contracts";
import { parseInput, withViewer, type ActionResult } from "@/server/actions";
import { bookMeeting, cancelMeeting, markMeetingDone } from "@/server/application/schedule";

// A meeting shows on Meetings, Follow-ups, the dashboard and the lead page, so refresh them all.
const refresh = (res: ActionResult) => {
  if (res.ok) revalidatePath("/", "layout");
  return res;
};

export async function bookMeetingAction(raw: unknown) {
  const p = parseInput(meetingInput, raw);
  if (!p.ok) return p.result;
  return refresh(await withViewer((ctx, d) => bookMeeting(d, ctx, p.data)));
}

export async function markMeetingDoneAction(id: string) {
  return refresh(await withViewer((ctx, d) => markMeetingDone(d, ctx, id)));
}

export async function cancelMeetingAction(id: string) {
  return refresh(await withViewer((ctx, d) => cancelMeeting(d, ctx, id)));
}
