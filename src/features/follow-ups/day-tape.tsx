"use client";
import { useEffect, useRef, useState } from "react";
import { Pin } from "@/components/flagline/icons";
import { fmtTime } from "@/server/domain/time";
import { FOLLOW_UP_TYPE_LABEL } from "@/server/domain/types";
import type { FollowUpRow } from "@/server/queries";
import { TAPE_HOURS, TAPE_SPAN, TAPE_START, hourLabel, tapeLifts, tapePos } from "./logic";
import s from "./follow-ups.module.css";

/** The working day, 9 am to 9 pm, as a ruled tape: a temperature flag per open follow-up today, the lime pin at now. */
export function DayTape({ items, now, onGo }: { items: FollowUpRow[]; now: Date; onGo: (f: FollowUpRow) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1000);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const sorted = [...items].sort((a, b) => +a.dueAt - +b.dueAt);
  const xs = sorted.map((f) => tapePos(f.dueAt));
  const lifts = tapeLifts(xs, width);
  const nowX = tapePos(now);

  return (
    <div className={s.tape} ref={ref}>
      <div className={s.past} style={{ width: `${nowX}%` }} />
      <div className={s.rule} />
      {TAPE_HOURS.map((h) => (
        <span key={h} className={`${s.hr} ${h % 3 ? s.minor : ""}`} style={{ left: `${((h * 60 - TAPE_START) / TAPE_SPAN) * 100}%` }}>
          {hourLabel(h)}
        </span>
      ))}
      {sorted.map((f, i) => {
        const label = `${f.lead.name}, ${FOLLOW_UP_TYPE_LABEL[f.type]}, ${fmtTime(f.dueAt)}${f.bucket === "overdue" ? ", overdue" : ""}`;
        return (
          <button key={f.id} type="button" className={s.flag} style={{ left: `${xs[i]}%`, bottom: 38 + lifts[i] * 24 }} aria-label={label} title={`${f.lead.name}, ${fmtTime(f.dueAt)}`} onClick={() => onGo(f)}>
            <svg className={f.lead.temperature} width="28" height="22" viewBox="0 0 28 22" aria-hidden>
              <path d="M3 1v20" stroke="var(--ink)" strokeWidth="2" />
              <path d="M4 2l14 5-14 5z" fill="currentColor" />
            </svg>
          </button>
        );
      })}
      <div className={s.now} style={{ left: `${nowX}%` }}>
        <Pin />
        <span>Now</span>
      </div>
    </div>
  );
}
