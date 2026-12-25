"use server";
import { revalidatePath } from "next/cache";
import { followUpInput, meetingInput, moveStageInput, noteInput, temperatureInput } from "@/contracts";
import { parseInput, withViewer, type ActionResult } from "@/server/actions";
import { addNote, checkPhone, createLead, markVisitDone, moveLeadStage, setTemperature, updateLead } from "@/server/application/leads";
import { bookMeeting, scheduleFollowUp } from "@/server/application/schedule";
import type { Stage, Temperature } from "@/server/domain/types";
import { leadFormInput } from "./form-schema";

// A lead change shows on the lead, the lists, the dashboard, the calendar and the sidebar's overdue count.
const refresh = (res: ActionResult) => {
  if (res.ok) revalidatePath("/", "layout");
  return res;
};

export async function moveStageAction(id: string, stage: Stage) {
  const p = parseInput(moveStageInput, { stage });
  if (!p.ok) return p.result;
  return refresh(await withViewer((ctx, d) => moveLeadStage(d, ctx, id, p.data.stage)));
}

export async function markVisitDoneAction(id: string) {
  return refresh(await withViewer((ctx, d) => markVisitDone(d, ctx, id)));
}

export async function setTemperatureAction(id: string, temperature: Temperature) {
  const p = parseInput(temperatureInput, { temperature });
  if (!p.ok) return p.result;
  return refresh(await withViewer((ctx, d) => setTemperature(d, ctx, id, p.data.temperature)));
}

export async function addNoteAction(id: string, body: string) {
  const p = parseInput(noteInput, { body });
  if (!p.ok) return p.result;
  return refresh(await withViewer((ctx, d) => addNote(d, ctx, id, p.data.body)));
}

export async function scheduleFollowUpAction(raw: unknown) {
  const p = parseInput(followUpInput, raw);
  if (!p.ok) return p.result;
  return refresh(await withViewer((ctx, d) => scheduleFollowUp(d, ctx, p.data)));
}

export async function bookMeetingAction(raw: unknown) {
  const p = parseInput(meetingInput, raw);
  if (!p.ok) return p.result;
  return refresh(await withViewer((ctx, d) => bookMeeting(d, ctx, p.data)));
}

/** Creates a lead (no id) or updates one. Same contract as the form validates with. */
export async function saveLeadAction(id: string | null, raw: unknown) {
  const p = parseInput(leadFormInput, raw);
  if (!p.ok) return p.result;
  return refresh(await withViewer((ctx, d) => (id ? updateLead(d, ctx, id, p.data) : createLead(d, ctx, p.data))));
}

export async function checkPhoneAction(phone: string, exceptId?: string) {
  return withViewer((ctx, d) => checkPhone(d, ctx, phone, exceptId));
}
