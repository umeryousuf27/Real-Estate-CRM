import type { CompleteFollowUpInput, FollowUpInput, MeetingInput } from "@/contracts";
import { fail, ok, type Result } from "../domain/result";
import { meetingsOverlap } from "../domain/rules";
import { fmtShortDay, fmtTime } from "../domain/time";
import { FOLLOW_UP_TYPE_LABEL, MEETING_TYPE_LABEL, OUTCOME_LABEL, type FollowUp, type Lead, type Meeting } from "../domain/types";
import { canSeeLead, loadLead } from "./access";
import { activity, visitDoneIn, type Changed } from "./leads";
import type { Ctx, Deps, Tx } from "./ports";

/**
 * Follow-ups and meetings. A site visit or office meeting is one event shown in two places:
 * a follow-up (on Follow-ups) linked to a meeting (on the calendar). Booking either creates both,
 * and finishing or cancelling either keeps the pair in step.
 */

const fmt = (d: Date) => `${fmtShortDay(d)}, ${fmtTime(d)}`;

function pairIn(deps: Deps, ctx: Ctx, tx: Tx, lead: Lead, type: "visit" | "meeting", startsAt: Date, note: string, durationMin = 60, place?: "office" | "site", projectId?: string) {
  const meetingId = deps.db.newId();
  const followUpId = deps.db.newId();
  const meeting: Meeting = {
    id: meetingId,
    agencyId: ctx.agencyId,
    leadId: lead.id,
    type,
    place: type === "visit" ? "site" : (place ?? "office"),
    projectId: projectId ?? lead.projectId,
    startsAt,
    durationMin,
    followUpId,
    createdBy: ctx.userId,
  };
  const followUp: FollowUp = { id: followUpId, agencyId: ctx.agencyId, leadId: lead.id, type, note, dueAt: startsAt, meetingId, createdBy: ctx.userId };
  tx.put("meetings", meeting);
  tx.put("followUps", followUp);
  tx.put("activities", activity(deps, ctx, lead.id, "meeting_booked", `${MEETING_TYPE_LABEL[type]} booked for ${fmt(startsAt)}`));
  return { meeting, followUp };
}

export function scheduleFollowUp(deps: Deps, ctx: Ctx, input: FollowUpInput): Result<Changed<FollowUp>> {
  const found = loadLead(deps, ctx, input.leadId);
  if (!found.ok) return found;
  const lead = found.value;
  const note = input.note ?? FOLLOW_UP_TYPE_LABEL[input.type];
  return ok(
    deps.db.transaction(ctx.agencyId, (tx) => {
      if (input.type === "visit" || input.type === "meeting") return pairIn(deps, ctx, tx, lead, input.type, input.dueAt, note).followUp;
      const f: FollowUp = { id: deps.db.newId(), agencyId: ctx.agencyId, leadId: lead.id, type: input.type, note, dueAt: input.dueAt, createdBy: ctx.userId };
      tx.put("followUps", f);
      tx.put("activities", activity(deps, ctx, lead.id, "follow_up_booked", `${FOLLOW_UP_TYPE_LABEL[input.type]} booked for ${fmt(input.dueAt)}`, note));
      return f;
    }),
  );
}

function loadFollowUp(deps: Deps, ctx: Ctx, id: string): Result<{ f: FollowUp; lead: Lead }> {
  const f = deps.db.get("followUps", id);
  const lead = f && deps.db.get("leads", f.leadId);
  if (!f || !lead || f.agencyId !== ctx.agencyId || !canSeeLead(ctx, lead)) return fail("not_found", "That follow-up doesn't exist or isn't yours");
  return ok({ f, lead });
}

/** Outcome is required; the next follow-up is optional, except that a booked visit needs its date. */
export function completeFollowUp(deps: Deps, ctx: Ctx, id: string, input: CompleteFollowUpInput): Result<Changed<{ done: FollowUp; next?: FollowUp }>> {
  const found = loadFollowUp(deps, ctx, id);
  if (!found.ok) return found;
  const { f, lead } = found.value;
  if (f.doneAt) return fail("conflict", "That follow-up is already done");
  const next = input.outcome === "visit_booked" && input.next ? { ...input.next, type: "visit" as const } : input.next;
  return ok(
    deps.db.transaction(ctx.agencyId, (tx) => {
      const done: FollowUp = { ...f, doneAt: ctx.now, outcome: input.outcome, doneNote: input.note };
      tx.put("followUps", done);
      tx.put("activities", activity(deps, ctx, lead.id, "follow_up_done", `${FOLLOW_UP_TYPE_LABEL[f.type]} done: ${OUTCOME_LABEL[input.outcome]}`, input.note ?? f.note));
      let current = { ...lead, lastActivityAt: ctx.now };
      // Completing a visit follow-up means the visit happened.
      if (f.meetingId) {
        const m = deps.db.get("meetings", f.meetingId);
        if (m && !m.doneAt) tx.put("meetings", { ...m, doneAt: ctx.now });
        if (f.type === "visit") current = visitDoneIn(deps, ctx, tx, current, deps.db.get("projects", lead.projectId)?.name ?? "the site");
      }
      tx.put("leads", current);
      let created: FollowUp | undefined;
      if (next) {
        const note = input.outcome === "visit_booked" ? "Site visit" : `Follow up: ${OUTCOME_LABEL[input.outcome].toLowerCase()}`;
        if (next.type === "visit" || next.type === "meeting") created = pairIn(deps, ctx, tx, current, next.type, next.dueAt, note).followUp;
        else {
          created = { id: deps.db.newId(), agencyId: ctx.agencyId, leadId: lead.id, type: next.type, note, dueAt: next.dueAt, createdBy: ctx.userId };
          tx.put("followUps", created);
        }
      }
      return { done, next: created };
    }),
  );
}

/** Quick done from the dashboard: no outcome form. */
export function markFollowUpDone(deps: Deps, ctx: Ctx, id: string): Result<Changed<FollowUp>> {
  const found = loadFollowUp(deps, ctx, id);
  if (!found.ok) return found;
  const { f, lead } = found.value;
  if (f.doneAt) return fail("conflict", "That follow-up is already done");
  return ok(
    deps.db.transaction(ctx.agencyId, (tx) => {
      const done = { ...f, doneAt: ctx.now };
      tx.put("followUps", done);
      tx.put("activities", activity(deps, ctx, lead.id, "follow_up_done", `${FOLLOW_UP_TYPE_LABEL[f.type]} done`, f.note));
      tx.put("leads", { ...lead, lastActivityAt: ctx.now });
      return done;
    }),
  );
}

export function bookMeeting(deps: Deps, ctx: Ctx, input: MeetingInput): Result<Changed<{ meeting: Meeting; overlaps: Meeting[] }>> {
  const found = loadLead(deps, ctx, input.leadId);
  if (!found.ok) return found;
  const lead = found.value;
  const projectId = input.projectId ?? lead.projectId;
  const project = deps.db.get("projects", projectId);
  if (!project || project.agencyId !== ctx.agencyId) return fail("validation", "Choose a project", { projectId: "Choose a project" });
  const draft = { startsAt: input.startsAt, durationMin: input.durationMin };
  // Only meetings the viewer may see: an agent must not learn about other agents' leads through a clash.
  const visible = (m: Meeting) => {
    const l = deps.db.get("leads", m.leadId);
    return !!l && canSeeLead(ctx, l);
  };
  const overlaps = deps.db.list("meetings", ctx.agencyId).filter((m) => !m.cancelledAt && meetingsOverlap(m, draft) && visible(m));
  return ok(
    deps.db.transaction(ctx.agencyId, (tx) => {
      const { meeting } = pairIn(deps, ctx, tx, lead, input.type, input.startsAt, MEETING_TYPE_LABEL[input.type], input.durationMin, input.place, projectId);
      return { meeting, overlaps };
    }),
  );
}

function loadMeeting(deps: Deps, ctx: Ctx, id: string): Result<{ m: Meeting; lead: Lead }> {
  const m = deps.db.get("meetings", id);
  const lead = m && deps.db.get("leads", m.leadId);
  if (!m || !lead || m.agencyId !== ctx.agencyId || !canSeeLead(ctx, lead)) return fail("not_found", "That meeting doesn't exist or isn't yours");
  return ok({ m, lead });
}

export function markMeetingDone(deps: Deps, ctx: Ctx, id: string): Result<Changed<Meeting>> {
  const found = loadMeeting(deps, ctx, id);
  if (!found.ok) return found;
  const { m, lead } = found.value;
  if (m.doneAt) return fail("conflict", "That meeting is already done");
  if (m.cancelledAt) return fail("conflict", "That meeting was cancelled");
  return ok(
    deps.db.transaction(ctx.agencyId, (tx) => {
      const done = { ...m, doneAt: ctx.now };
      tx.put("meetings", done);
      const fu = m.followUpId ? deps.db.get("followUps", m.followUpId) : undefined;
      if (fu && !fu.doneAt) tx.put("followUps", { ...fu, doneAt: ctx.now, doneNote: m.type === "visit" ? "Visit done" : "Meeting done" });
      if (m.type === "visit") visitDoneIn(deps, ctx, tx, lead, deps.db.get("projects", m.projectId)?.name ?? "the site");
      else {
        tx.put("activities", activity(deps, ctx, lead.id, "meeting_done", "Office meeting done", "Pruvia office"));
        tx.put("leads", { ...lead, lastActivityAt: ctx.now });
      }
      return done;
    }),
  );
}

export function cancelMeeting(deps: Deps, ctx: Ctx, id: string): Result<Changed<Meeting>> {
  const found = loadMeeting(deps, ctx, id);
  if (!found.ok) return found;
  const { m, lead } = found.value;
  if (m.cancelledAt) return fail("conflict", "That meeting is already cancelled");
  return ok(
    deps.db.transaction(ctx.agencyId, (tx) => {
      const cancelled = { ...m, cancelledAt: ctx.now };
      tx.put("meetings", cancelled);
      if (m.followUpId) tx.remove("followUps", m.followUpId);
      tx.put("activities", activity(deps, ctx, lead.id, "meeting_cancelled", `${MEETING_TYPE_LABEL[m.type]} cancelled`, fmt(m.startsAt)));
      return cancelled;
    }),
  );
}
