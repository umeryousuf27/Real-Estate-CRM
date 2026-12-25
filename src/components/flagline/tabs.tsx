"use client";
import { useLayoutEffect, useRef } from "react";
import { useCountRoll } from "./motion";

export interface TabItem<K extends string> {
  key: K;
  label: string;
  /** Shorter label for phones, so every tab fits. */
  short?: string;
  count?: number;
}

function Count({ n }: { n: number }) {
  return <b>{useCountRoll(n)}</b>;
}

/** Text tabs on a rule, Oswald counts, an Action Blue line that slides to the selection. Arrow keys move. */
export function Tabs<K extends string>({ items, value, onChange, label, panelId }: { items: TabItem<K>[]; value: K; onChange: (k: K) => void; label: string; panelId: string }) {
  const list = useRef<HTMLDivElement>(null);
  const ind = useRef<HTMLSpanElement>(null);
  const first = useRef(true);

  useLayoutEffect(() => {
    const place = () => {
      const b = list.current?.querySelector<HTMLElement>(`[data-tab="${value}"]`);
      if (!b || !ind.current) return;
      if (first.current) ind.current.style.transition = "none";
      ind.current.style.setProperty("--x", `${b.offsetLeft}px`);
      ind.current.style.setProperty("--s", String(b.offsetWidth / 100));
      if (first.current) {
        void ind.current.getBoundingClientRect();
        ind.current.style.transition = "";
        first.current = false;
      }
    };
    place();
    const ro = new ResizeObserver(() => {
      first.current = true;
      place();
    });
    if (list.current) ro.observe(list.current);
    return () => ro.disconnect();
  }, [value]);

  const onKey = (e: React.KeyboardEvent) => {
    const i = items.findIndex((t) => t.key === value);
    const n = items.length;
    const to = ({ ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: n - 1 } as Record<string, number>)[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const k = items[(to + n) % n].key;
    onChange(k);
    list.current?.querySelector<HTMLElement>(`[data-tab="${k}"]`)?.focus();
  };

  return (
    <div className="tabs flagline-tabs" role="tablist" aria-label={label} ref={list} onKeyDown={onKey}>
      {items.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          id={`tab-${t.key}`}
          data-tab={t.key}
          aria-selected={t.key === value}
          aria-controls={panelId}
          tabIndex={t.key === value ? 0 : -1}
          onClick={() => t.key !== value && onChange(t.key)}
        >
          <span className="tab-lg">{t.label}</span>
          <span className="tab-sm">{t.short ?? t.label}</span>
          {t.count !== undefined && <Count n={t.count} />}
        </button>
      ))}
      <span className="ind" ref={ind} aria-hidden />
    </div>
  );
}
