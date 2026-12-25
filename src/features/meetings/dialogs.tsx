"use client";
import { useEffect, useRef, useState } from "react";
import { FieldError, FormAlert } from "@/components/flagline/field";
import { ClockIcon, PeopleIcon, SiteIcon } from "@/components/flagline/icons";
import { CallButton, LeadSummary, WhatsAppButton } from "@/components/flagline/lead";
import { meetingEnd, meetingsOverlap } from "@/server/domain/rules";
import { fmtLongDay, fmtTime, karachiDate } from "@/server/domain/time";
import { MEETING_TYPE_LABEL, type MeetingType, type Place } from "@/server/domain/types";
import type { MeetingRow } from "@/server/queries";
import s from "./meetings.module.css";

export type LeadOption = { id: string; name: string; projectId: string; projectName: string };
export type BookDraft = { leadId: string; type: MeetingType; place: Place; projectId: string; date: string; time: string; durationMin: number };

export const TypeIcon = ({ type }: { type: MeetingType }) => (type === "visit" ? <SiteIcon /> : <PeopleIcon />);
// shortcut: the office address is fixed to Pruvia's; take it from the agency once agencies store one.
export const where = (m: Pick<MeetingRow, "place" | "projectName">) => (m.place === "office" ? "Pruvia office, Scheme 33" : `${m.projectName} site office`);

/** A <dialog> opened with showModal() while `open` is true. */
function useModal(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (open && d && !d.open) d.showModal();
    else if (!open && d?.open) d.close();
  }, [open]);
  return ref;
}

export function DetailDialog({ m, now, onClose, onDone, onCancel }: { m: MeetingRow | null; now: Date; onClose: () => void; onDone: (m: MeetingRow) => void; onCancel: (m: MeetingRow) => void }) {
  const ref = useModal(!!m);
  return (
    <dialog ref={ref} className="dlg" aria-labelledby="dTitle" onClose={onClose}>
      {m && (
        <div className="dlg-form">
          <h2 className="h2" id="dTitle">
            {MEETING_TYPE_LABEL[m.type]} with {m.lead.name}
          </h2>
          <LeadSummary lead={m.lead} />
          <dl className={s.facts}>
            <dt>When</dt>
            <dd>
              {fmtLongDay(m.startsAt)}, {fmtTime(m.startsAt)} to {fmtTime(meetingEnd(m))}
            </dd>
            <dt>Where</dt>
            <dd>{where(m)}</dd>
            <dt>Status</dt>
            <dd>{m.doneAt ? "Done" : m.startsAt < now ? "Started" : "Booked"}</dd>
          </dl>
          <div className="dlg-actions">
            {m.doneAt ? (
              <>
                <WhatsAppButton lead={m.lead} />
                <button type="button" className="btn primary" onClick={onClose}>
                  Close
                </button>
              </>
            ) : (
              <>
                <button type="button" className={`btn quiet ${s.grow}`} onClick={() => onCancel(m)}>
                  Cancel meeting
                </button>
                <CallButton lead={m.lead} />
                <WhatsAppButton lead={m.lead} />
                <button type="button" className="btn primary" onClick={() => onDone(m)}>
                  {m.type === "visit" ? "Mark visit done" : "Mark done"}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}

const DURATIONS: [number, string][] = [
  [30, "30 min"],
  [60, "1 hour"],
  [90, "1 h 30"],
  [120, "2 hours"],
];

export function BookDialog({
  draft,
  leads,
  projects,
  meetings,
  now,
  onClose,
  onBook,
}: {
  draft: BookDraft | null;
  leads: LeadOption[];
  projects: { id: string; name: string }[];
  meetings: MeetingRow[];
  now: Date;
  onClose: () => void;
  /** Resolves to field errors and a message when the booking is refused. */
  onBook: (f: BookDraft, clashShown: boolean) => Promise<{ message: string; fields?: Record<string, string> } | null>;
}) {
  const ref = useModal(!!draft);
  const [f, setF] = useState<BookDraft | null>(draft);
  const [err, setErr] = useState<{ message: string; fields?: Record<string, string> } | null>(null);
  const [pending, setPending] = useState(false);
  // A new draft (a new opening of the dialog) resets the form.
  const [shown, setShown] = useState(draft);
  if (shown !== draft) {
    setShown(draft);
    setF(draft);
    setErr(null);
  }

  const start = f?.date && f.time ? karachiDate(f.date, f.time) : null;
  const valid = !!start && !isNaN(+start);
  const clash = valid && f ? meetings.find((m) => meetingsOverlap(m, { startsAt: start, durationMin: f.durationMin })) : undefined;
  const set = (patch: Partial<BookDraft>) => setF((x) => (x ? { ...x, ...patch } : x));
  const fe = err?.fields ?? {};
  const inv = (k: string, id: string) => (fe[k] ? { "aria-invalid": true, "aria-describedby": `${id}-err` } : {});

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f || pending) return;
    setPending(true);
    const res = await onBook(f, !!clash);
    setPending(false);
    setErr(res);
  };

  return (
    <dialog ref={ref} className="dlg" aria-labelledby="nTitle" onClose={onClose}>
      {f && (
        <form className="dlg-form" onSubmit={submit}>
          <h2 className="h2" id="nTitle">
            Book meeting
          </h2>
          <FormAlert message={err?.message} />
          <div className="field">
            <label htmlFor="nLead">Lead</label>
            <select id="nLead" required value={f.leadId} onChange={(e) => set({ leadId: e.target.value, projectId: leads.find((l) => l.id === e.target.value)?.projectId ?? f.projectId })} {...inv("leadId", "nLead")}>
              {leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} · {l.projectName}
                </option>
              ))}
            </select>
            <FieldError id="nLead" message={fe.leadId} />
          </div>
          <div className={s.two}>
            <div className="field">
              <label htmlFor="nType">Type</label>
              <select id="nType" value={f.type} onChange={(e) => set(e.target.value === "visit" ? { type: "visit", place: "site" } : { type: "meeting" })}>
                <option value="visit">Site visit</option>
                <option value="meeting">Office meeting</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="nPlace">Place</label>
              {/* A site visit is always at the project site. */}
              <select id="nPlace" value={f.place} disabled={f.type === "visit"} onChange={(e) => set({ place: e.target.value as Place })}>
                <option value="site">Project site</option>
                <option value="office">Pruvia office</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="nProject">Project</label>
            <select id="nProject" value={f.projectId} onChange={(e) => set({ projectId: e.target.value })} {...inv("projectId", "nProject")}>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <FieldError id="nProject" message={fe.projectId} />
          </div>
          <div className={s.three}>
            <div className="field">
              <label htmlFor="nDate">Date</label>
              <input id="nDate" type="date" required value={f.date} onChange={(e) => set({ date: e.target.value })} {...inv("startsAt", "nDate")} />
              <FieldError id="nDate" message={fe.startsAt} />
            </div>
            <div className="field">
              <label htmlFor="nTime">Start</label>
              <input id="nTime" type="time" required min="09:00" max="20:00" step={900} value={f.time} onChange={(e) => set({ time: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="nDur">Length</label>
              <select id="nDur" value={f.durationMin} onChange={(e) => set({ durationMin: +e.target.value })}>
                {DURATIONS.map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className={`${s.status} ${clash ? s.clash : ""}`} aria-live="polite">
            {clash ? (
              <>
                <ClockIcon />
                Overlaps {clash.lead.name}, {fmtTime(clash.startsAt)} to {fmtTime(meetingEnd(clash))}
              </>
            ) : !valid ? (
              ""
            ) : start < now ? (
              "This time has already passed"
            ) : (
              "Free at this time"
            )}
          </p>
          <div className="dlg-actions">
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn primary" disabled={pending}>
              Book
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
