"use client";
import { Fragment, useLayoutEffect, useRef, useState } from "react";
import { ChatIcon, ClockIcon, PeopleIcon, PhoneIcon, SiteIcon } from "@/components/flagline/icons";
import { CallButton, LeadSummary, WhatsAppButton } from "@/components/flagline/lead";
import { EASE, ghostOut, prefersReducedMotion, useFlip } from "@/components/flagline/motion";
import { Tabs } from "@/components/flagline/tabs";
import { useToast } from "@/components/flagline/toast";
import { followUpBucket, sameDay, type FollowUpBucket } from "@/server/domain/rules";
import { fmtLongDay, fmtTime, fmtWhen, overdueText } from "@/server/domain/time";
import { FOLLOW_UP_TYPE_LABEL, OUTCOME_LABEL, type FollowUpType } from "@/server/domain/types";
import type { FollowUpBoard, FollowUpRow } from "@/server/queries";
import { completeFollowUpAction } from "./actions";
import { DayTape } from "./day-tape";
import { CompleteDialog, ScheduleDialog, type CompletePayload, type LeadOption } from "./dialogs";
import s from "./follow-ups.module.css";

const TABS: { key: FollowUpBucket; label: string; short: string }[] = [
  { key: "overdue", label: "Overdue", short: "Overdue" },
  { key: "today", label: "Later today", short: "Later" },
  { key: "upcoming", label: "Upcoming", short: "Upcoming" },
  { key: "done", label: "Done today", short: "Done" },
];
const EMPTY: Record<FollowUpBucket, string> = {
  overdue: "Nothing overdue",
  today: "Nothing else due today",
  upcoming: "Nothing booked yet. Schedule a follow-up to see it here.",
  done: "Nothing completed yet today",
};
const ICON: Record<FollowUpType, typeof PhoneIcon> = { call: PhoneIcon, whatsapp: ChatIcon, visit: SiteIcon, meeting: PeopleIcon };
const NO_IDS: ReadonlySet<string> = new Set();

/** New rows fade and rise 6px (a short fade under reduced motion); a tab switch staggers them 40ms apart. */
function enter(el: HTMLElement, delay: number) {
  if (prefersReducedMotion()) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
  else el.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 260, delay, easing: EASE, fill: "backwards" });
}

export function FollowUpsScreen({ board, now, leads }: { board: FollowUpBoard; now: Date; leads: LeadOption[] }) {
  const toast = useToast();
  const [tab, setTab] = useState<FollowUpBucket>(board.overdue.length ? "overdue" : "today");
  const [completing, setCompleting] = useState<FollowUpRow | null>(null);
  const [scheduling, setScheduling] = useState<string | null>(null);
  // Rows completed here but not yet gone from the server's board; cleared when a fresh board arrives.
  const [gone, setGone] = useState(NO_IDS);
  const [seen, setSeen] = useState(board);
  if (seen !== board) {
    setSeen(board);
    setGone(NO_IDS);
  }
  const flip = useFlip<HTMLUListElement>();
  const pending = useRef<{ focus?: string; next?: boolean }>({});
  const prev = useRef<{ tab: FollowUpBucket; ids: Set<string> } | null>(null);

  const rows = (b: FollowUpBucket) => board[b].filter((f) => !gone.has(f.id));
  const list = rows(tab);
  const onTape = [...rows("overdue").filter((f) => sameDay(f.dueAt, now)), ...rows("today")];

  const focusRow = (root: HTMLElement, id: string) => {
    const li = root.querySelector<HTMLElement>(`[data-flip="${id}"]`);
    if (!li) return false;
    li.focus({ preventScroll: true });
    li.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    li.animate([{ backgroundColor: "var(--ground)" }, { backgroundColor: "var(--ground)", offset: 0.15 }, { backgroundColor: "transparent" }], { duration: 700 });
    return true;
  };

  useLayoutEffect(() => {
    const root = flip.ref.current;
    if (!root) return;
    const els = [...root.querySelectorAll<HTMLElement>("li[data-flip]")];
    const p = prev.current;
    if (p) {
      const switched = p.tab !== tab;
      els.forEach((el, i) => (switched || !p.ids.has(el.dataset.flip!)) && enter(el, switched ? Math.min(i, 6) * 40 : 0));
    }
    prev.current = { tab, ids: new Set(els.map((el) => el.dataset.flip!)) };
    const want = pending.current.focus;
    if (want && focusRow(root, want)) pending.current.focus = undefined;
    if (pending.current.next) {
      pending.current.next = false;
      (root.querySelector<HTMLElement>("[data-complete]") ?? document.getElementById(`tab-${tab}`))?.focus({ preventScroll: true });
    }
  });

  /** Show a follow-up's row: switch to its tab, then focus and flash it once it is rendered. */
  const go = (id: string, bucket: FollowUpBucket) => {
    pending.current.focus = id;
    if (bucket !== tab) setTab(bucket);
    else if (flip.ref.current && focusRow(flip.ref.current, id)) pending.current.focus = undefined;
  };

  const complete = async (f: FollowUpRow, input: CompletePayload, text: string) => {
    const li = flip.ref.current?.querySelector<HTMLElement>(`[data-flip="${f.id}"]`);
    if (li) ghostOut(li);
    flip.capture();
    pending.current.next = true;
    setCompleting(null);
    setGone((g) => new Set(g).add(f.id));
    const res = await completeFollowUpAction(f.id, input);
    if (res.ok) toast(text, res.undoId);
    else {
      setGone((g) => {
        const n = new Set(g);
        n.delete(f.id);
        return n;
      });
      toast(res.error.message);
    }
  };

  const booked = (id: string, dueAt: Date, text: string, undoId?: string) => {
    setScheduling(null);
    toast(text, undoId);
    go(id, followUpBucket({ dueAt }, new Date()) ?? "upcoming");
  };

  return (
    <div className={s.page}>
      <div className={s.header}>
        <div>
          <h1 className="h1">Follow-ups</h1>
          <p className={s.sub}>{fmtLongDay(now).replace(" ", ", ")}</p>
        </div>
        <button type="button" className="btn primary" onClick={() => setScheduling("")}>
          <span className={s.long}>Schedule follow-up</span>
          <span className={s.short}>Schedule</span>
        </button>
      </div>

      <section className="panel" aria-labelledby="tape-title">
        <div className="panel-head">
          <h2 className="h2" id="tape-title">
            Today
          </h2>
          <p>Each flag is a follow-up still open today</p>
        </div>
        <DayTape items={onTape} now={now} onGo={(f) => go(f.id, f.bucket ?? "today")} />
      </section>

      {board.visitedNothingBooked.length > 0 && (
        <section className="panel" aria-labelledby="nudge-title">
          <div className="panel-head">
            <h2 className="h2" id="nudge-title">
              Visited, no follow-up booked
            </h2>
            <p>Book the next step while they are interested</p>
          </div>
          <ul className={s.list}>
            {board.visitedNothingBooked.map((l) => (
              <li key={l.id} className={`${s.row} ${s.nudgeRow}`}>
                <div className={s.who}>
                  <LeadSummary lead={l} />
                </div>
                <div className={s.acts}>
                  <CallButton lead={l} />
                  <WhatsAppButton lead={l} />
                  <button type="button" className="btn primary" onClick={() => setScheduling(l.id)}>
                    Book follow-up
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={`panel ${s.listPanel}`} aria-label="Follow-up list">
        <div className={s.tabsWrap}>
          <Tabs items={TABS.map((t) => ({ ...t, count: rows(t.key).length }))} value={tab} onChange={setTab} label="Follow-ups by time" panelId="fu-list" />
        </div>
        <ul className={s.list} id="fu-list" role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={-1} ref={flip.ref}>
          {list.length === 0 && <li className="empty">{EMPTY[tab]}</li>}
          {list.map((f, i) => (
            <Fragment key={f.id}>
              {tab === "upcoming" && (i === 0 || !sameDay(list[i - 1].dueAt, f.dueAt)) && <li className={s.day}>{fmtLongDay(f.dueAt)}</li>}
              <Row f={f} now={now} onComplete={() => setCompleting(f)} />
            </Fragment>
          ))}
        </ul>
      </section>

      <CompleteDialog target={completing} now={now} onClose={() => setCompleting(null)} onDone={complete} />
      <ScheduleDialog open={scheduling} leads={leads} now={now} onClose={() => setScheduling(null)} onBooked={booked} />
    </div>
  );
}

function Row({ f, now, onComplete }: { f: FollowUpRow; now: Date; onComplete: () => void }) {
  const Icon = ICON[f.type];
  const overdue = f.bucket === "overdue";
  const done = f.bucket === "done";
  return (
    <li data-flip={f.id} tabIndex={-1} className={s.row}>
      <div className={s.when}>
        {overdue ? (
          <>
            <span className="late">
              <ClockIcon />
              {overdueText(f.dueAt, now)}
            </span>
            <small>was {sameDay(f.dueAt, now) ? fmtTime(f.dueAt) : fmtWhen(f.dueAt, now)}</small>
          </>
        ) : done && f.doneAt ? (
          <>
            {fmtTime(f.doneAt)}
            <small>done</small>
          </>
        ) : (
          fmtTime(f.dueAt)
        )}
      </div>
      <div className={s.who}>
        <LeadSummary lead={f.lead} />
      </div>
      <div className={s.task}>
        <Icon />
        {done ? (
          <span>
            {f.outcome ? OUTCOME_LABEL[f.outcome] : "Done"}
            <small>
              {FOLLOW_UP_TYPE_LABEL[f.type]}: {f.note}
              {f.doneNote ? ` · ${f.doneNote}` : ""}
            </small>
          </span>
        ) : (
          <span>
            {FOLLOW_UP_TYPE_LABEL[f.type]}
            <small>{f.note}</small>
          </span>
        )}
      </div>
      <div className={s.acts}>
        {f.type === "call" && !done && <CallButton lead={f.lead} />}
        <WhatsAppButton lead={f.lead} urgent={overdue} />
        {!done && (
          <button type="button" className="btn" data-complete aria-label={`Complete follow-up with ${f.lead.name}`} onClick={onComplete}>
            Complete
          </button>
        )}
      </div>
    </li>
  );
}
