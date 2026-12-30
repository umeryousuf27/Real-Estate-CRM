"use client";
import { useState } from "react";
import { FormAlert } from "@/components/flagline/field";
import type { ActionResult } from "@/server/actions";
import { dayKey } from "@/server/domain/rules";
import { karachiDate } from "@/server/domain/time";
import { bookMeetingAction, scheduleFollowUpAction } from "./actions";
import s from "./lead-detail.module.css";

/** yyyy-mm-dd in Karachi, `days` from now: the dialogs' default dates. */
export const dayFromNow = (now: Date, days: number) => dayKey(new Date(+now + days * 864e5));

type Done = (res: Extract<ActionResult, { ok: true }>, startsAt: Date, type: string) => void;

function useSubmit(call: (f: FormData) => Promise<{ res: ActionResult; at: Date; type: string } | string>, onDone: Done) {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    const out = await call(new FormData(form));
    setBusy(false);
    if (typeof out === "string") return setError(out);
    if (!out.res.ok) return setError(Object.values(out.res.error.fields ?? {})[0] ?? out.res.error.message);
    setError(undefined);
    form.closest("dialog")?.close();
    onDone(out.res, out.at, out.type);
  };
  return { error, busy, submit, clear: () => setError(undefined) };
}

const when = (f: FormData, date: string, time: string) => karachiDate(String(f.get(date)), String(f.get(time)));

export function ScheduleDialog({ ref, leadId, now, onDone }: { ref: React.Ref<HTMLDialogElement>; leadId: string; now: Date; onDone: Done }) {
  const { error, busy, submit, clear } = useSubmit(async (f) => {
    const dueAt = when(f, "date", "time");
    if (Number.isNaN(+dueAt)) return "Choose a date and time";
    const type = String(f.get("type"));
    return { res: await scheduleFollowUpAction({ leadId, type, note: f.get("note"), dueAt: dueAt.toISOString() }), at: dueAt, type };
  }, onDone);
  return (
    <dialog ref={ref} className={`dlg ${s.dlgW}`} aria-labelledby="fu-title" onClose={clear}>
      <form className="dlg-form" onSubmit={submit}>
        <h2 id="fu-title" className="h2">
          Schedule follow-up
        </h2>
        <FormAlert message={error} />
        <label className="field">
          Type
          <select name="type" defaultValue="call">
            <option value="call">Call</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="visit">Site visit</option>
            <option value="meeting">Office meeting</option>
          </select>
        </label>
        <div className={s.two}>
          <label className="field">
            Date
            <input type="date" name="date" required defaultValue={dayFromNow(now, 2)} />
          </label>
          <label className="field">
            Time
            <input type="time" name="time" required defaultValue="11:00" />
          </label>
        </div>
        <label className="field">
          Note
          <input name="note" maxLength={100} autoComplete="off" placeholder="What to do" />
        </label>
        <div className="dlg-actions">
          <button type="button" className="btn" onClick={(e) => e.currentTarget.closest("dialog")?.close()}>
            Cancel
          </button>
          <button className="btn primary" disabled={busy}>
            Schedule
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function MeetingDialog({ ref, leadId, now, onDone }: { ref: React.Ref<HTMLDialogElement>; leadId: string; now: Date; onDone: Done }) {
  const [type, setType] = useState("visit");
  const { error, busy, submit, clear } = useSubmit(async (f) => {
    const startsAt = when(f, "date", "time");
    if (Number.isNaN(+startsAt)) return "Choose a date and time";
    // A site visit is always at the project site.
    const place = type === "visit" ? "site" : String(f.get("place"));
    return { res: await bookMeetingAction({ leadId, type, place, startsAt: startsAt.toISOString(), durationMin: f.get("dur") }), at: startsAt, type };
  }, onDone);
  return (
    <dialog
      ref={ref}
      className={`dlg ${s.dlgW}`}
      aria-labelledby="mt-title"
      onClose={() => {
        clear();
        setType("visit");
      }}
    >
      <form className="dlg-form" onSubmit={submit}>
        <h2 id="mt-title" className="h2">
          Book meeting
        </h2>
        <FormAlert message={error} />
        <div className={s.two}>
          <label className="field">
            Type
            <select name="type" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="visit">Site visit</option>
              <option value="meeting">Office meeting</option>
            </select>
          </label>
          <label className="field">
            Place
            <select name="place" key={type} defaultValue={type === "visit" ? "site" : "office"} disabled={type === "visit"}>
              <option value="site">Project site</option>
              <option value="office">Provia office</option>
            </select>
          </label>
        </div>
        <div className={s.two}>
          <label className="field">
            Date
            <input type="date" name="date" required defaultValue={dayFromNow(now, 3)} />
          </label>
          <label className="field">
            Start
            <input type="time" name="time" required defaultValue="11:00" step={900} />
          </label>
        </div>
        <label className="field">
          Length
          <select name="dur" defaultValue="60">
            <option value="30">30 min</option>
            <option value="60">1 hour</option>
            <option value="90">1 h 30</option>
          </select>
        </label>
        <div className="dlg-actions">
          <button type="button" className="btn" onClick={(e) => e.currentTarget.closest("dialog")?.close()}>
            Cancel
          </button>
          <button className="btn primary" disabled={busy}>
            Book
          </button>
        </div>
      </form>
    </dialog>
  );
}
