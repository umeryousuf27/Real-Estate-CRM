"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { FieldError, FormAlert } from "@/components/flagline/field";
import { sameDay } from "@/server/domain/rules";
import { fmtLongDay, fmtTime, karachiDate } from "@/server/domain/time";
import { FOLLOW_UP_TYPES, FOLLOW_UP_TYPE_LABEL, OUTCOMES, OUTCOME_LABEL, type FollowUpType, type Outcome } from "@/server/domain/types";
import type { FollowUpRow } from "@/server/queries";
import { scheduleFollowUpAction } from "./actions";
import { dayAfter, nextDue, type NextChoice } from "./logic";
import s from "./follow-ups.module.css";

export interface CompletePayload {
  outcome: Outcome;
  note?: string;
  next?: { type: FollowUpType; dueAt: string };
}

/** "tomorrow", "today" or "Sunday 27 December" */
function relDay(d: Date, now: Date) {
  if (sameDay(d, now)) return "today";
  if (sameDay(d, new Date(+now + 864e5))) return "tomorrow";
  return fmtLongDay(d);
}

/** A native modal dialog that opens while `open` is true; Escape or Cancel calls onClose. */
function useModal(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null);
  // Layout effect, so the dialog has closed (and handed focus back) before the screen moves focus on.
  useLayoutEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return ref;
}

const TypeOptions = () =>
  FOLLOW_UP_TYPES.map((t) => (
    <option key={t} value={t}>
      {FOLLOW_UP_TYPE_LABEL[t]}
    </option>
  ));

export function CompleteDialog({ target, now, onClose, onDone }: { target: FollowUpRow | null; now: Date; onClose: () => void; onDone: (f: FollowUpRow, input: CompletePayload, toast: string) => void }) {
  const ref = useModal(!!target);
  return (
    <dialog ref={ref} className="dlg" aria-labelledby="done-title" onClose={onClose}>
      {target && <CompleteForm key={target.id} f={target} now={now} onCancel={() => ref.current?.close()} onDone={onDone} />}
    </dialog>
  );
}

const NEXT: [NextChoice, string][] = [
  ["2d", "In 2 days"],
  ["1d", "Tomorrow"],
  ["pick", "Pick a date"],
  ["none", "None"],
];

function CompleteForm({ f, now, onCancel, onDone }: { f: FollowUpRow; now: Date; onCancel: () => void; onDone: (f: FollowUpRow, input: CompletePayload, toast: string) => void }) {
  const [outcome, setOutcome] = useState<Outcome | "">("");
  const [note, setNote] = useState("");
  const [next, setNext] = useState<NextChoice>("2d");
  const [date, setDate] = useState(() => dayAfter(now, 2));
  const [time, setTime] = useState("11:00");
  const [type, setType] = useState<FollowUpType>(f.type);
  const [errors, setErrors] = useState<{ outcome?: string; next?: string }>({});
  const visit = outcome === "visit_booked";

  const pickOutcome = (o: Outcome) => {
    setOutcome(o);
    setErrors((e) => ({ ...e, outcome: undefined }));
    // A booked visit must be on the calendar: the next follow-up becomes a site visit on a chosen date.
    if (o === "visit_booked") {
      setType("visit");
      setNext("pick");
    }
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const due = nextDue(next, now, date, time);
    const errs: typeof errors = {};
    if (!outcome) errs.outcome = "Choose an outcome";
    if (next === "pick" && !due) errs.next = visit ? "Choose when the visit is" : "Choose a date and time";
    if (errs.outcome || errs.next) {
      setErrors(errs);
      e.currentTarget.querySelector<HTMLElement>(errs.outcome ? "[name=outcome]" : "[name=date]")?.focus();
      return;
    }
    const nextType = visit ? "visit" : type;
    const text = due ? `Done. Next: ${FOLLOW_UP_TYPE_LABEL[nextType].toLowerCase()} ${relDay(due, now)}, ${fmtTime(due)}` : `Follow-up with ${f.lead.name} completed`;
    onDone(f, { outcome: outcome as Outcome, note: note.trim() || undefined, next: due ? { type: nextType, dueAt: due.toISOString() } : undefined }, text);
  };

  return (
    <form className={s.form} onSubmit={submit} noValidate>
      <h2 className="h2" id="done-title">
        Complete follow-up
      </h2>
      <p className={s.lede}>
        {f.lead.name} · {FOLLOW_UP_TYPE_LABEL[f.type]}: {f.note}
      </p>
      <fieldset className={s.fieldset} aria-describedby={errors.outcome ? "outcome-err" : undefined}>
        <legend>Outcome</legend>
        <div className="chips">
          {OUTCOMES.map((o) => (
            <label key={o}>
              <input type="radio" name="outcome" value={o} checked={outcome === o} onChange={() => pickOutcome(o)} aria-invalid={!!errors.outcome || undefined} />
              {OUTCOME_LABEL[o]}
            </label>
          ))}
        </div>
        <FieldError id="outcome" message={errors.outcome} />
      </fieldset>
      <div className="field">
        <label htmlFor="done-note">Note</label>
        <textarea id="done-note" name="note" maxLength={200} placeholder="Optional" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <fieldset className={s.fieldset}>
        <legend>Next follow-up</legend>
        <div className="chips">
          {NEXT.map(([k, label]) => (
            <label key={k}>
              <input type="radio" name="next" value={k} checked={next === k} disabled={k === "none" && visit} onChange={() => setNext(k)} />
              {label}
            </label>
          ))}
        </div>
        {next === "pick" && (
          <div className={s.two}>
            <div className="field">
              <label htmlFor="done-date">Date</label>
              <input id="done-date" type="date" name="date" value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={!!errors.next || undefined} aria-describedby={errors.next ? "next-err" : undefined} />
            </div>
            <div className="field">
              <label htmlFor="done-time">Time</label>
              <input id="done-time" type="time" name="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          </div>
        )}
        <FieldError id="next" message={errors.next} />
        {next !== "none" && (
          <div className="field">
            <label htmlFor="done-type">Type</label>
            <select id="done-type" name="type" value={visit ? "visit" : type} disabled={visit} onChange={(e) => setType(e.target.value as FollowUpType)}>
              <TypeOptions />
            </select>
          </div>
        )}
      </fieldset>
      <div className="dlg-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn primary">
          Complete
        </button>
      </div>
    </form>
  );
}

export interface LeadOption {
  id: string;
  name: string;
  projectName: string;
}

/** `open` is null when closed, else the lead to preselect (or "" for none). */
export function ScheduleDialog({ open, leads, now, onClose, onBooked }: { open: string | null; leads: LeadOption[]; now: Date; onClose: () => void; onBooked: (id: string, dueAt: Date, toast: string, undoId?: string) => void }) {
  const ref = useModal(open !== null);
  return (
    <dialog ref={ref} className="dlg" aria-labelledby="new-title" onClose={onClose}>
      {open !== null && <ScheduleForm key={open} leadId={open} leads={leads} now={now} onCancel={() => ref.current?.close()} onBooked={onBooked} />}
    </dialog>
  );
}

function ScheduleForm({ leadId, leads, now, onCancel, onBooked }: { leadId: string; leads: LeadOption[]; now: Date; onCancel: () => void; onBooked: (id: string, dueAt: Date, toast: string, undoId?: string) => void }) {
  const [lead, setLead] = useState(leadId || leads[0]?.id || "");
  const [type, setType] = useState<FollowUpType>("call");
  const [date, setDate] = useState(() => dayAfter(now, 2));
  const [time, setTime] = useState("11:00");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string>();

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const due = /^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(time) ? karachiDate(date, time) : null;
    if (!due || Number.isNaN(+due)) {
      setErrors({ dueAt: "Choose a date and time" });
      return;
    }
    setBusy(true);
    const res = await scheduleFollowUpAction({ leadId: lead, type, note, dueAt: due.toISOString() });
    setBusy(false);
    if (!res.ok) {
      setErrors(res.error.fields ?? {});
      setMessage(res.error.fields ? undefined : res.error.message);
      return;
    }
    const name = leads.find((l) => l.id === lead)?.name ?? "Lead";
    onBooked((res.data as { id: string }).id, due, `${name}: ${FOLLOW_UP_TYPE_LABEL[type].toLowerCase()} booked for ${relDay(due, now)}, ${fmtTime(due)}`, res.undoId);
  };

  return (
    <form className={s.form} onSubmit={submit} noValidate>
      <h2 className="h2" id="new-title">
        Schedule follow-up
      </h2>
      <FormAlert message={message} />
      <div className="field">
        <label htmlFor="new-lead">Lead</label>
        <select id="new-lead" name="lead" value={lead} onChange={(e) => setLead(e.target.value)} aria-invalid={!!errors.leadId || undefined} aria-describedby={errors.leadId ? "leadId-err" : undefined}>
          {leads.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name} · {l.projectName}
            </option>
          ))}
        </select>
        <FieldError id="leadId" message={errors.leadId} />
      </div>
      <div className="field">
        <label htmlFor="new-type">Type</label>
        <select id="new-type" name="type" value={type} onChange={(e) => setType(e.target.value as FollowUpType)}>
          <TypeOptions />
        </select>
      </div>
      <div className={s.two}>
        <div className="field">
          <label htmlFor="new-date">Date</label>
          <input id="new-date" type="date" name="date" required value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={!!errors.dueAt || undefined} aria-describedby={errors.dueAt ? "dueAt-err" : undefined} />
        </div>
        <div className="field">
          <label htmlFor="new-time">Time</label>
          <input id="new-time" type="time" name="time" required value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
      </div>
      <FieldError id="dueAt" message={errors.dueAt} />
      <div className="field">
        <label htmlFor="new-note">Note</label>
        <input id="new-note" name="note" maxLength={100} placeholder="What to do" autoComplete="off" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <div className="dlg-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn primary" disabled={busy}>
          Schedule
        </button>
      </div>
    </form>
  );
}
