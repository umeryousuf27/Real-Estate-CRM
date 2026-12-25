"use client";
import { useLayoutEffect, useRef } from "react";
import { Pin } from "./icons";
import { useCountRoll } from "./motion";
import styles from "./stage-tape.module.css";

export interface TapeStop {
  key: string;
  label: string;
  /** Large Oswald numeral (dashboard counts). */
  count?: number;
  /** Small line under the label (reached date on the lead page). */
  sub?: string;
  /** "ahead" draws a dashed, muted tape (stages not reached yet). */
  ahead?: boolean;
}

function Num({ n }: { n: number }) {
  return <b className={styles.num}>{useCountRoll(n)}</b>;
}

/**
 * The pipeline as a measured tape: one tick per stage, the lime pin over the selected one.
 * The pin glides (420ms) when the selection changes. Arrow keys move along the tape.
 */
export function StageTape({ stops, selected, onSelect, label, describe }: { stops: TapeStop[]; selected: number; onSelect: (i: number) => void; label: string; describe?: (stop: TapeStop, i: number) => string }) {
  const rail = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLSpanElement>(null);
  const first = useRef(true);

  useLayoutEffect(() => {
    const place = (animate: boolean) => {
      const b = rail.current?.querySelectorAll<HTMLElement>("[data-stop]")[selected];
      const p = pin.current;
      if (!b || !p) return;
      if (!animate) p.style.transition = "none";
      p.style.setProperty("--x", `${b.offsetLeft + b.offsetWidth / 2}px`);
      p.style.setProperty("--y", `${b.offsetTop}px`);
      if (!animate) {
        void p.getBoundingClientRect();
        p.style.transition = "";
      }
    };
    place(!first.current);
    first.current = false;
    const ro = new ResizeObserver(() => place(false));
    if (rail.current) ro.observe(rail.current);
    return () => ro.disconnect();
  }, [selected]);

  const onKey = (e: React.KeyboardEvent) => {
    const btns = [...(rail.current?.querySelectorAll<HTMLElement>("[data-stop]") ?? [])];
    const i = btns.indexOf(document.activeElement as HTMLElement);
    const n = btns.length;
    const to = ({ ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: n - 1 } as Record<string, number>)[e.key];
    if (i < 0 || to === undefined) return;
    e.preventDefault();
    btns[(to + n) % n]?.focus();
  };

  return (
    <div className={styles.rail} ref={rail} role="group" aria-label={label} onKeyDown={onKey}>
      {stops.map((s, i) => (
        <button
          key={s.key}
          type="button"
          data-stop
          className={`${styles.tick} ${s.ahead ? styles.ahead : ""}`}
          aria-pressed={i === selected}
          tabIndex={i === selected ? 0 : -1}
          aria-label={describe ? describe(s, i) : s.count !== undefined ? `${s.label}: ${s.count} leads` : s.label}
          onClick={() => onSelect(i)}
        >
          {s.count !== undefined && <Num n={s.count} />}
          <i className={styles.strip} />
          <small className={styles.label}>{s.label}</small>
          {s.sub && <small className={styles.sub}>{s.sub}</small>}
        </button>
      ))}
      <span className={styles.pin} ref={pin}>
        <Pin />
      </span>
    </div>
  );
}
