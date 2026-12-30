"use client";
import Link from "next/link";
import { useOptimistic, useRef, useState, useTransition } from "react";
import { CalendarIcon, ChatIcon, CheckIcon, ChevronLeft, ClockIcon, EditIcon, FlagIcon, LockIcon, NoteIcon, PeopleIcon, PhoneIcon, PlusIcon, SiteIcon, StageIcon } from "@/components/flagline/icons";
import { CallButton, ProjectTag, TempMark, WhatsAppButton } from "@/components/flagline/lead";
import { prefersReducedMotion } from "@/components/flagline/motion";
import { StageTape } from "@/components/flagline/stage-tape";
import { Tabs } from "@/components/flagline/tabs";
import { useToast } from "@/components/flagline/toast";
import type { ActionResult } from "@/server/actions";
import { formatBudget, stageIndex } from "@/server/domain/rules";
import { fmtDayMonth, fmtRelativeDay, fmtTime, overdueText } from "@/server/domain/time";
import {
  FOLLOW_UP_TYPE_LABEL,
  MEETING_TYPE_LABEL,
  OUTCOME_LABEL,
  PROPERTY_TYPE_LABEL,
  PURPOSE_LABEL,
  SIZE_UNIT_LABEL,
  SOURCE_LABEL,
  STAGE_LABEL,
  STAGES,
  TEMPERATURE_LABEL,
  TEMPERATURES,
  type ActivityKind,
  type FollowUpType,
  type Stage,
  type Temperature,
} from "@/server/domain/types";
import type { LeadDetail } from "@/server/queries";
import { addNoteAction, markVisitDoneAction, moveStageAction, setTemperatureAction } from "./actions";
import { MeetingDialog, ScheduleDialog } from "./dialogs";
import s from "./lead-detail.module.css";

type TabKey = "activity" | "fu" | "mt" | "notes";
type Live = { stage: Stage; temperature: Temperature; visited: boolean };

const TYPE_ICON: Record<FollowUpType, (p: { size?: number }) => React.ReactNode> = { call: PhoneIcon, whatsapp: ChatIcon, visit: SiteIcon, meeting: PeopleIcon };

function TempIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 2v12" />
      <path d="M3.5 2.5l9 3.5-9 3.5z" />
    </svg>
  );
}

const KIND_ICON: Record<ActivityKind, () => React.ReactNode> = {
  created: () => <PlusIcon />,
  stage: () => <StageIcon />,
  visit_done: () => <SiteIcon />,
  follow_up_done: () => <CheckIcon size={16} />,
  follow_up_booked: () => <CalendarIcon />,
  meeting_booked: () => <CalendarIcon />,
  meeting_done: () => <PeopleIcon />,
  meeting_cancelled: () => <CalendarIcon />,
  temperature: () => <TempIcon />,
  note: () => <NoteIcon />,
  updated: () => <EditIcon />,
};


export function LeadDetailView({ detail, now }: { detail: LeadDetail; now: Date }) {
  const { lead, followUps, meetings, activity, notes, nextFollowUp } = detail;
  const toast = useToast();
  const [live, patch] = useOptimistic<Live, Partial<Live>>({ stage: lead.stage, temperature: lead.storedTemperature, visited: lead.visited }, (a, b) => ({ ...a, ...b }));
  const [, start] = useTransition();
  const [tab, setTab] = useState<TabKey>("activity");
  const [animate, setAnimate] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);
  const fuDlg = useRef<HTMLDialogElement>(null);
  const mtDlg = useRef<HTMLDialogElement>(null);

  const temp: Temperature = live.visited ? "hot" : live.temperature;
  const current = stageIndex(live.stage);
  const when = (d: Date) => `${fmtRelativeDay(d, now)}, ${fmtTime(d)}`;
  const overdue = followUps.some((f) => !f.doneAt && f.dueAt < now);

  /** Run a write, optimistic where it helps; show the server's message if it refuses. */
  const run = (call: () => Promise<ActionResult>, done: (r: Extract<ActionResult, { ok: true }>) => void, optimistic?: Partial<Live>) =>
    start(async () => {
      if (optimistic) patch(optimistic);
      const res = await call();
      if (res.ok) done(res);
      else toast(res.error.message);
    });

  const moveTo = (i: number) => {
    const stage = STAGES[i];
    if (stage === live.stage) return;
    run(() => moveStageAction(lead.id, stage), (r) => toast(`${lead.name} moved to ${STAGE_LABEL[stage]}`, r.undoId), { stage });
  };
  const setTemp = (t: Temperature) => {
    if (live.visited || t === live.temperature) return;
    run(() => setTemperatureAction(lead.id, t), (r) => toast(`${lead.name} is now ${TEMPERATURE_LABEL[t]}`, r.undoId), { temperature: t });
  };
  const visitDone = () =>
    run(() => markVisitDoneAction(lead.id), (r) => toast(`${lead.name}: visit done, now hot`, r.undoId), {
      visited: true,
      stage: current < stageIndex("visit_scheduled") ? "visit_scheduled" : live.stage,
    });

  const selectTab = (k: TabKey) => {
    setAnimate(true);
    setTab(k);
  };
  const openDialog = (d: HTMLDialogElement | null) => {
    sheet.current?.close();
    d?.querySelector("form")?.reset();
    d?.showModal();
  };
  const goFollowUps = () => {
    selectTab("fu");
    const b = document.getElementById("tab-fu");
    b?.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    b?.focus({ preventScroll: true });
  };

  // Stage stops: the date each stage was reached; an optimistic move forward counts as today.
  const stops = STAGES.map((st, i) => {
    const at = lead.stageReachedAt[st] ?? (i <= current ? now : undefined);
    return { key: st, label: STAGE_LABEL[st], ahead: i > current, sub: i > current || !at ? "—" : i === current ? `since ${fmtDayMonth(at)}` : fmtDayMonth(at) };
  });

  const enter = (i: number) => (animate ? { className: "enter", style: { animationDelay: `${Math.min(i, 6) * 40}ms` } } : {});

  const actionList = (
    <>
      <button type="button" className="btn primary" onClick={() => openDialog(fuDlg.current)}>
        <CalendarIcon />
        Schedule follow-up
      </button>
      <button type="button" className="btn" onClick={() => openDialog(mtDlg.current)}>
        <SiteIcon />
        Book meeting
      </button>
      {!live.visited && live.stage !== "closed" && (
        <button
          type="button"
          className="btn"
          onClick={() => {
            sheet.current?.close();
            visitDone();
          }}
        >
          <SiteIcon />
          Mark visit done
        </button>
      )}
      <Link className="btn" href={`/leads/${lead.id}/edit`}>
        <EditIcon />
        Edit lead
      </Link>
    </>
  );

  const tempSeg = (labelledBy: string) => (
    <div className={`seg ${s.seg}`} role="group" aria-labelledby={labelledBy}>
      {TEMPERATURES.map((t) => (
        <button key={t} type="button" aria-pressed={temp === t} disabled={live.visited} onClick={() => setTemp(t)}>
          <FlagIcon temperature={t} size={14} />
          {TEMPERATURE_LABEL[t]}
          {live.visited && temp === t && <LockIcon />}
        </button>
      ))}
    </div>
  );

  const openFus = followUps.filter((f) => !f.doneAt).sort((a, b) => +a.dueAt - +b.dueAt);
  const doneFus = followUps.filter((f) => f.doneAt).sort((a, b) => +b.dueAt - +a.dueAt);

  return (
    <div className={s.root}>
      <Link className={s.crumb} href="/leads">
        <ChevronLeft />
        Leads
      </Link>
      <div className={s.layout}>
        <div className={`${s.col} ${s.main}`}>
          <section className={s.headPanel} aria-labelledby="lead-name">
            <div className={s.title}>
              <h1 id="lead-name" className="h1">
                {lead.name}
              </h1>
              <TempMark temperature={temp} />
            </div>
            <div className={`meta ${s.meta}`}>
              <ProjectTag name={lead.projectName} />
              <span>{lead.qualified ? "Qualified" : "Non-qualified"}</span>
              {live.visited && <span>Visit done</span>}
              <span>via {SOURCE_LABEL[lead.source]}</span>
              <span>Agent {lead.agentName}</span>
              <span className={s.metaPhone}>{lead.phone}</span>
            </div>
            {nextFollowUp && (
              <p className={s.due}>
                {nextFollowUp.dueAt < now ? (
                  <>
                    <ClockIcon />
                    <span>
                      {overdueText(nextFollowUp.dueAt, now)}: {nextFollowUp.note}
                    </span>
                  </>
                ) : (
                  <span style={{ fontWeight: 500 }}>
                    Next: {FOLLOW_UP_TYPE_LABEL[nextFollowUp.type].toLowerCase()} {fmtRelativeDay(nextFollowUp.dueAt, now).toLowerCase()}, {fmtTime(nextFollowUp.dueAt)}
                  </span>
                )}
                <button type="button" className="btn link" onClick={goFollowUps}>
                  Follow-ups
                </button>
              </p>
            )}
          </section>

          <section className={`panel ${s.stagePanel} ${s.stage}`} aria-labelledby="stage-title">
            <div className="panel-head">
              <h2 id="stage-title" className="h2">
                Stage
              </h2>
              <p>{live.stage === "closed" ? "Closed" : "Tap a stage to move the lead"}</p>
            </div>
            <StageTape
              stops={stops}
              selected={current}
              onSelect={moveTo}
              label="Pipeline stage"
              describe={(st, i) => (i === current ? `${st.label}, current stage` : i < current ? `${st.label}, reached ${st.sub}. Move lead here` : `${st.label}. Move lead here`)}
            />
          </section>

          <section className={`panel ${s.tabsPanel} ${s.tabs}`} aria-label="History">
            <Tabs
              label="Lead history"
              panelId="lead-history"
              value={tab}
              onChange={selectTab}
              items={[
                { key: "activity", label: "Activity", count: activity.length },
                { key: "fu", label: "Follow-ups", count: followUps.length },
                { key: "mt", label: "Meetings", count: meetings.length },
                { key: "notes", label: "Notes", count: notes.length },
              ]}
            />
            <div id="lead-history" role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={-1}>
              {tab === "activity" && (
                <ul className={s.timeline} key="activity">
                  {activity.map((a, i) => (
                    <li key={a.id} {...enter(i)}>
                      <div className={s.when}>
                        <b>{fmtRelativeDay(a.at, now)}</b>
                        {fmtTime(a.at)}
                      </div>
                      <div className={s.what}>
                        {KIND_ICON[a.kind]()}
                        <span>
                          {a.text}
                          {a.sub && <small>{a.sub}</small>}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {tab === "fu" &&
                (followUps.length ? (
                  <ul className={s.rows} key="fu">
                    {[...openFus, ...doneFus].map((f, i) => {
                      const late = !f.doneAt && f.dueAt < now;
                      const Icon = TYPE_ICON[f.type];
                      const done = f.doneAt ? (f.outcome ? OUTCOME_LABEL[f.outcome] : (f.doneNote ?? "Done")) : null;
                      return (
                        <li key={f.id} {...enter(i)}>
                          <div className={s.when}>
                            {late ? (
                              <span className="late">
                                <ClockIcon />
                                {overdueText(f.dueAt, now)}
                              </span>
                            ) : (
                              when(f.dueAt)
                            )}
                            <small>{f.doneAt ? "Done" : late ? `was ${fmtTime(f.dueAt)}` : "Booked"}</small>
                          </div>
                          <div className={s.what}>
                            <Icon />
                            <span>
                              {done ?? FOLLOW_UP_TYPE_LABEL[f.type]}
                              <small>
                                {done ? `${FOLLOW_UP_TYPE_LABEL[f.type]}: ` : ""}
                                {f.note}
                              </small>
                            </span>
                          </div>
                          <div>
                            {!f.doneAt && (
                              <Link className="btn" href="/follow-ups">
                                Open
                              </Link>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className={s.empty}>No follow-ups yet. Schedule one so this lead isn’t forgotten.</p>
                ))}

              {tab === "mt" &&
                (meetings.length ? (
                  <ul className={s.rows} key="mt">
                    {meetings.map((m, i) => {
                      const Icon = TYPE_ICON[m.type];
                      return (
                        <li key={m.id} {...enter(i)}>
                          <div className={s.when}>
                            {when(m.startsAt)}
                            <small>
                              {m.doneAt ? "Done" : "Booked"} · {m.durationMin} min
                            </small>
                          </div>
                          <div className={s.what}>
                            <Icon />
                            <span>
                              {MEETING_TYPE_LABEL[m.type]}
                              <small>{m.place === "office" ? "Provia office, Scheme 33" : `${m.projectName} site office`}</small>
                            </span>
                          </div>
                          <div>
                            <Link className="btn" href="/meetings">
                              Calendar
                            </Link>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className={s.empty}>No meetings yet. Book a site visit when the lead is ready.</p>
                ))}

              {tab === "notes" && <Notes leadId={lead.id} notes={notes} when={when} animate={animate} />}
            </div>
          </section>
        </div>

        <aside className={`${s.col} ${s.side}`} aria-label="Contact and actions">
          <section className={`panel ${s.contact}`} aria-labelledby="contact-title">
            <div className="panel-head">
              <h2 id="contact-title" className="h2">
                Contact
              </h2>
            </div>
            <div className={s.num}>{lead.phone}</div>
            <div className={s.contactBtns}>
              <CallButton lead={lead} />
              <WhatsAppButton lead={lead} urgent={overdue} />
            </div>
          </section>
          <section className={`panel ${s.actionsPanel}`} aria-labelledby="actions-title">
            <div className="panel-head">
              <h2 id="actions-title" className="h2">
                Actions
              </h2>
            </div>
            <div className={s.actions}>{actionList}</div>
            <div className={s.tempBlock}>
              <div className="panel-head">
                <h2 id="temp-title" className="h2">
                  Temperature
                </h2>
              </div>
              {tempSeg("temp-title")}
              {live.visited && <p className={`hint ${s.hint}`}>Hot since the site visit</p>}
            </div>
          </section>
          <section className={`panel ${s.reqPanel}`} aria-labelledby="req-title">
            <div className="panel-head">
              <h2 id="req-title" className="h2">
                Requirements
              </h2>
              <Link className="btn small" href={`/leads/${lead.id}/edit`} aria-label={`Edit ${lead.name}`}>
                Edit
              </Link>
            </div>
            <dl className={s.req}>
              <dt>Looking for</dt>
              <dd>{lead.propertyType ? PROPERTY_TYPE_LABEL[lead.propertyType] : "—"}</dd>
              <dt>Size</dt>
              <dd>{lead.sizeValue ? `${lead.sizeValue} ${SIZE_UNIT_LABEL[lead.sizeUnit ?? "sq_yd"]}` : "—"}</dd>
              <dt>Purpose</dt>
              <dd>{lead.purpose ? PURPOSE_LABEL[lead.purpose] : "—"}</dd>
              <dt>Budget</dt>
              <dd>{formatBudget(lead.budgetMinLakh, lead.budgetMaxLakh) ?? "—"}</dd>
              {lead.otherRequirements && (
                <>
                  <dt>Other</dt>
                  <dd>{lead.otherRequirements}</dd>
                </>
              )}
            </dl>
          </section>
        </aside>
      </div>

      <div className={s.sticky}>
        <CallButton lead={lead} />
        <WhatsAppButton lead={lead} urgent={overdue} />
        <button type="button" className="btn" aria-haspopup="dialog" onClick={() => sheet.current?.showModal()}>
          Actions
        </button>
      </div>

      <dialog ref={sheet} className="dlg sheet" aria-labelledby="sheet-title" onClick={(e) => e.target === sheet.current && sheet.current?.close()}>
        <h2 id="sheet-title" className="h2">
          Actions
        </h2>
        <div className={`${s.actions} ${s.sheetActions}`}>{actionList}</div>
        <div className={s.tempBlock}>
          <p className={s.sheetTempTitle} id="sheet-temp-title">
            Temperature
          </p>
          {tempSeg("sheet-temp-title")}
          {live.visited && <p className={`hint ${s.hint}`}>Hot since the site visit</p>}
        </div>
        <div className="dlg-actions" style={{ marginTop: 16 }}>
          <button type="button" className="btn" onClick={() => sheet.current?.close()}>
            Close
          </button>
        </div>
      </dialog>

      <ScheduleDialog
        ref={fuDlg}
        leadId={lead.id}
        now={now}
        onDone={(r, at, type) => {
          selectTab("fu");
          toast(`${FOLLOW_UP_TYPE_LABEL[type as FollowUpType]} booked for ${when(at)}`, r.undoId);
        }}
      />
      <MeetingDialog
        ref={mtDlg}
        leadId={lead.id}
        now={now}
        onDone={(r, at, type) => {
          selectTab("mt");
          toast(`${FOLLOW_UP_TYPE_LABEL[type as FollowUpType]} booked for ${when(at)}`, r.undoId);
        }}
      />
    </div>
  );
}

function Notes({ leadId, notes, when, animate }: { leadId: string; notes: LeadDetail["notes"]; when: (d: Date) => string; animate: boolean }) {
  const toast = useToast();
  const [text, setText] = useState("");
  const [busy, start] = useTransition();
  const box = useRef<HTMLTextAreaElement>(null);
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return box.current?.focus();
    start(async () => {
      const res = await addNoteAction(leadId, text);
      if (!res.ok) return toast(res.error.message);
      setText("");
      box.current?.focus();
      toast("Note saved", res.undoId);
    });
  };
  return (
    <div className={s.notes}>
      <form onSubmit={save}>
        <label htmlFor="note-text">Add a note</label>
        <textarea id="note-text" ref={box} className={s.textarea} maxLength={500} placeholder="What did you learn about this lead?" value={text} onChange={(e) => setText(e.target.value)} />
        <div className={s.bar}>
          <span className="hint">{text.length} / 500</span>
          <button className="btn primary" disabled={busy}>
            Save note
          </button>
        </div>
      </form>
      {notes.length ? (
        notes.map((n) => (
          <div key={n.id} className={`${s.note}${animate ? " enter" : ""}`}>
            <small>
              {when(n.at)} · {n.byName}
            </small>
            <p>{n.body}</p>
          </div>
        ))
      ) : (
        <p className={s.empty}>No notes yet.</p>
      )}
    </div>
  );
}
