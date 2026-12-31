"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { CheckIcon, ClockIcon, FlagIcon } from "@/components/flagline/icons";
import { LeadSummary, WhatsAppButton } from "@/components/flagline/lead";
import { ghostOut, useCountRoll, useFlip } from "@/components/flagline/motion";
import { StageTape } from "@/components/flagline/stage-tape";
import { useToast } from "@/components/flagline/toast";
import { markFollowUpDoneAction } from "./actions";
import styles from "./dashboard.module.css";
import type { DashView } from "./view";

type FollowUp = DashView["followUps"][number];

function Figure({ href, n, label, icon }: { href: string; n: number; label: string; icon?: React.ReactNode }) {
  return (
    <Link href={href} className={styles.fig}>
      <b>
        {icon}
        <span>{useCountRoll(n)}</span>
      </b>
      <span className={styles.figLabel}>{label}</span>
    </Link>
  );
}

const without = (set: Set<string>, id: string) => {
  const next = new Set(set);
  next.delete(id);
  return next;
};

export function Dashboard({ view, agencyName }: { view: DashView; agencyName: string }) {
  const toast = useToast();
  const [stage, setStage] = useState(3); // Visit scheduled, as the prototype opens
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [fresh, setFresh] = useState<string | null>(null);
  const { ref: fuList, capture } = useFlip<HTMLUListElement>();
  const fuTitle = useRef<HTMLHeadingElement>(null);
  // Activity that arrives after the first paint enters; what was there at load does not.
  const [seen] = useState(() => new Set(view.activity.map((a) => a.id)));

  const current = view.stages[stage];
  const leads = view.leadsByStage[current.key];
  const followUps = view.followUps.filter((f) => !gone.has(f.id));

  // StageTape moves focus along the tape; on the dashboard the focused stage is also the selected one.
  const onTapeKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!e.defaultPrevented) return;
    const i = [...e.currentTarget.querySelectorAll("[data-stop]")].indexOf(document.activeElement as Element);
    if (i >= 0) setStage(i);
  };

  async function done(f: FollowUp, btn: HTMLButtonElement) {
    const li = btn.closest("li")!;
    const next = [...(fuList.current?.querySelectorAll<HTMLButtonElement>("[data-done]") ?? [])].find((b) => b !== btn);
    ghostOut(li);
    capture();
    setGone((g) => new Set(g).add(f.id));
    (next ?? fuTitle.current)?.focus({ preventScroll: true });
    const res = await markFollowUpDoneAction(f.id);
    const restore = () => {
      capture();
      setFresh(f.id);
      setGone((g) => without(g, f.id));
    };
    if (!res.ok) {
      restore();
      toast(res.error.message);
      return;
    }
    toast(`Follow-up with ${f.lead.name} marked done`, res.undoId, restore);
  }

  return (
    <div className={styles.page}>
      <div className={styles.top}>
        <div>
          <h1 className="h1">Today at {agencyName}</h1>
          <p className={styles.date}>{view.date}</p>
        </div>
        <Link href="/leads/new" className="btn primary fab">
          Add lead
        </Link>
      </div>

      <section className={styles.figures} aria-label="Today in numbers">
        <Figure href="/follow-ups" n={view.overdue} label="Overdue follow-ups" icon={<ClockIcon />} />
        <Figure href="/leads?temperature=hot" n={view.hot} label="Hot leads" icon={<FlagIcon temperature="hot" />} />
        <Figure href="/meetings" n={view.visitsToday} label="Visits today" />
      </section>

      <section className={`panel ${styles.pipeline}`} aria-labelledby="pipeline">
        <div className={`panel-head ${styles.head}`}>
          <h2 className="h2" id="pipeline">
            Pipeline
          </h2>
          <p>
            <span className={styles.coarse}>Tap a stage to list its leads</span>
            <span className={styles.fine}>Click a stage, or use the arrow keys</span>
          </p>
        </div>
        <div onKeyDown={onTapeKey}>
          <StageTape label="Pipeline stages" stops={view.stages} selected={stage} onSelect={setStage} />
        </div>
      </section>

      <div className={styles.cols}>
        <section className={`panel ${styles.leads}`} aria-labelledby="leadsTitle">
          <div className={`panel-head ${styles.head}`}>
            <h2 className="h2" id="leadsTitle">
              {current.label}
            </h2>
            <p aria-live="polite">
              {leads.length} {leads.length === 1 ? "lead" : "leads"} &middot; <Link href={`/leads?stage=${current.key}`}>All leads</Link>
            </p>
          </div>
          <ul className={styles.list} key={current.key}>
            {leads.map((l, i) => (
              <li key={l.id} className="enter" style={{ animationDelay: `${Math.min(i, 6) * 40}ms` }}>
                <LeadSummary lead={l} />
                <WhatsAppButton lead={l} />
              </li>
            ))}
            {!leads.length && <li className={`${styles.empty} enter`}>No leads in this stage. Add one or pick another stage.</li>}
          </ul>
        </section>

        <section className={`panel ${styles.fu}`} aria-labelledby="fuTitle">
          <div className={`panel-head ${styles.head}`}>
            <h2 className="h2" id="fuTitle" ref={fuTitle} tabIndex={-1}>
              Follow-ups
            </h2>
            <p>
              Oldest first &middot; <Link href="/follow-ups">All follow-ups</Link>
            </p>
          </div>
          <ul className={styles.list} ref={fuList}>
            {followUps.map((f) => (
              <li key={f.id} data-flip={f.id} className={f.id === fresh ? "enter" : undefined}>
                <div className="min-w-0">
                  <LeadSummary lead={f.lead} />
                  <div className="meta">
                    <span className={f.late ? "late" : undefined}>
                      {f.late && <ClockIcon />}
                      {f.when}
                    </span>
                    <span>{f.what}</span>
                  </div>
                </div>
                <div className={styles.rowActions}>
                  <WhatsAppButton lead={f.lead} urgent={f.late} />
                  <button type="button" className="btn icon" data-done aria-label={`Mark follow-up with ${f.lead.name} done`} onClick={(e) => done(f, e.currentTarget)}>
                    <CheckIcon />
                  </button>
                </div>
              </li>
            ))}
            {!followUps.length && <li className={`${styles.empty} enter`}>All follow-ups are done for today.</li>}
          </ul>
        </section>

        <section className={`panel ${styles.act}`} aria-labelledby="actTitle">
          <div className={`panel-head ${styles.head}`}>
            <h2 className="h2" id="actTitle">
              Recent activity
            </h2>
          </div>
          <ul className={styles.list}>
            {view.activity.map((a) => (
              <li key={a.id} className={seen.has(a.id) ? undefined : "enter"}>
                <span>
                  <Link className="lname" href={`/leads/${a.leadId}`}>
                    {a.name}
                  </Link>
                  : {a.text}
                </span>
                <span className="note">{a.time}</span>
              </li>
            ))}
            {!view.activity.length && <li className={styles.empty}>No activity yet. Changes to your leads show here.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}
