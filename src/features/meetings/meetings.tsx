"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ChevronLeft, ChevronRight, FlagIcon, PeopleIcon, Pin, SiteIcon } from "@/components/flagline/icons";
import { CallButton, LeadSummary, TempMark, WhatsAppButton } from "@/components/flagline/lead";
import { prefersReducedMotion, withViewTransition } from "@/components/flagline/motion";
import { useToast } from "@/components/flagline/toast";
import { dayKey, meetingEnd, meetingLanes } from "@/server/domain/rules";
import { fmtShortDay, fmtTime, karachiDate } from "@/server/domain/time";
import { MEETING_TYPE_LABEL, TEMPERATURE_LABEL } from "@/server/domain/types";
import type { MeetingRow } from "@/server/queries";
import { bookMeetingAction, cancelMeetingAction, markMeetingDoneAction } from "./actions";
import { BookDialog, DetailDialog, TypeIcon, where, type BookDraft, type LeadOption } from "./dialogs";
import s from "./meetings.module.css";
import { addDays, dayNum, defaultDay, H0, H1, HR, longDay, mondayOf, rangeText, shortWeekday, slotAt, weekDays, yAt } from "./week";

type Props = { week: string; now: Date; meetings: MeetingRow[]; leads: LeadOption[]; projects: { id: string; name: string }[] };

const HOURS = Array.from({ length: H1 - H0 + 1 }, (_, i) => H0 + i);
const phone = () => window.matchMedia("(max-width: 760px)").matches;
/** The element for a meeting in whichever view is showing. */
const shownEl = (id: string) => [...document.querySelectorAll<HTMLElement>(`[data-mid="${id}"]`)].find((el) => el.offsetParent);

export function Meetings({ week, now, meetings, leads, projects }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const today = dayKey(now);
  const thisWeek = mondayOf(today);
  const days = weekDays(week);

  // Wide screens open on the week; phones always show the day agenda (CSS), whatever this says.
  const [view, setView] = useState<"week" | "day">("week");
  const [picked, setPicked] = useState<string | null>(null);
  const day = picked && days.includes(picked) ? picked : defaultDay(week, today);
  // The direction the week last moved, for the slide.
  const [paged, setPaged] = useState({ week, dir: 0 });
  if (paged.week !== week) setPaged({ week, dir: week > paged.week ? 1 : -1 });

  const [detailId, setDetailId] = useState<string | null>(null);
  const [draft, setDraft] = useState<BookDraft | null>(null);
  const booked = useRef<string | null>(null);
  const scrollToNow = useRef(false);

  const byDay = new Map<string, MeetingRow[]>(days.map((k) => [k, []]));
  for (const m of meetings) byDay.get(dayKey(m.startsAt))?.push(m);
  const detail = meetings.find((m) => m.id === detailId) ?? null;

  const goWeek = (to: string) => {
    setPicked(null);
    if (to !== week) router.push(`${pathname}?week=${to}`, { scroll: false });
  };
  const goToday = () => {
    setPicked(today);
    scrollToNow.current = true;
    if (thisWeek !== week) router.push(`${pathname}?week=${thisWeek}`, { scroll: false });
  };
  useEffect(() => {
    if (!scrollToNow.current || week !== thisWeek) return;
    scrollToNow.current = false;
    if (view === "week" && !phone()) document.querySelector(`.${s.now}`)?.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  });

  const switchView = (v: "week" | "day", k?: string) =>
    withViewTransition(() =>
      flushSync(() => {
        if (k) setPicked(k);
        setView(v);
      }),
    );

  // After booking, bring the new meeting in and focus it once it is on screen (it may arrive a render later).
  useEffect(() => {
    const el = booked.current && shownEl(booked.current);
    if (!el) return;
    booked.current = null;
    el.classList.add("enter");
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "nearest" });
  });

  const openBook = (date?: string, time?: string) => {
    const lead = leads[0];
    const fallback = view === "day" || phone() ? day : week === thisWeek ? addDays(today, 2) : week;
    setDraft({ leadId: lead?.id ?? "", type: "visit", place: "site", projectId: lead?.projectId ?? projects[0]?.id ?? "", date: date ?? fallback, time: time ?? "11:00", durationMin: 60 });
  };

  const book = async (f: BookDraft, clashShown: boolean) => {
    const startsAt = karachiDate(f.date, f.time);
    const res = await bookMeetingAction({
      leadId: f.leadId,
      type: f.type,
      place: f.type === "visit" ? "site" : f.place,
      projectId: f.projectId,
      startsAt: isNaN(+startsAt) ? "" : startsAt.toISOString(),
      durationMin: f.durationMin,
    });
    if (!res.ok) return { message: res.error.message, fields: res.error.fields };
    const { meeting, overlaps } = res.data as { meeting: { id: string }; overlaps: { leadId: string; startsAt: Date }[] };
    setDraft(null);
    const k = dayKey(startsAt);
    setPicked(k);
    booked.current = meeting.id;
    if (mondayOf(k) !== week) router.push(`${pathname}?week=${mondayOf(k)}`, { scroll: false });
    const name = leads.find((l) => l.id === f.leadId)?.name ?? "the lead";
    // The dialog can only check the week on screen; report a clash it could not see.
    const o = !clashShown && overlaps[0];
    const extra = o ? `. Overlaps ${leads.find((l) => l.id === o.leadId)?.name ?? "another meeting"}, ${fmtTime(new Date(o.startsAt))}` : "";
    toast(`${MEETING_TYPE_LABEL[f.type]} with ${name} booked, ${fmtShortDay(startsAt)} ${fmtTime(startsAt)}${extra}`, res.undoId);
    return null;
  };

  const markDone = async (m: MeetingRow) => {
    setDetailId(null);
    const res = await markMeetingDoneAction(m.id);
    if (!res.ok) return toast(res.error.message);
    toast(m.type === "visit" ? `${m.lead.name}: visit done, now hot` : `Meeting with ${m.lead.name} marked done`, res.undoId);
  };

  const cancel = async (m: MeetingRow) => {
    setDetailId(null);
    const el = shownEl(m.id);
    // Fade it out now; the refreshed calendar drops it when the server answers.
    const anim = el && !prefersReducedMotion() ? el.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(.96)" }], { duration: 160, easing: "ease-out", fill: "forwards" }) : null;
    const res = await cancelMeetingAction(m.id);
    if (!res.ok) {
      anim?.cancel();
      return toast(res.error.message);
    }
    toast(`Meeting with ${m.lead.name} cancelled`, res.undoId);
  };

  return (
    <div className={s.root}>
      <div className={s.head}>
        <h1 className="h1">Meetings</h1>
        <button type="button" className="btn primary" onClick={() => openBook()}>
          <span className={s.long}>Book meeting</span>
          <span className={s.short}>Book</span>
        </button>
      </div>
      <div className={s.bar}>
        <div className={s.weeknav}>
          <button type="button" className="btn" onClick={goToday}>
            Today
          </button>
          <button type="button" className="btn icon" aria-label="Previous week" onClick={() => goWeek(addDays(week, -7))}>
            <ChevronLeft />
          </button>
          <button type="button" className="btn icon" aria-label="Next week" onClick={() => goWeek(addDays(week, 7))}>
            <ChevronRight />
          </button>
          <span className={s.range} aria-live="polite" tabIndex={-1}>
            {rangeText(week)}
          </span>
        </div>
        <div className={`seg ${s.viewseg}`} role="group" aria-label="View">
          {(["week", "day"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => v !== view && switchView(v)}>
              {v === "week" ? "Week" : "Day"}
            </button>
          ))}
        </div>
      </div>

      <section className={`panel ${s.weekPanel} ${view === "week" ? "" : s.panelOff}`} aria-label="Week calendar">
        {meetings.length === 0 && <p className={`${s.weekEmpty} enter`}>No meetings this week. Book one with the button above.</p>}
        <div key={week} className={`${s.week} ${paged.dir > 0 ? s.slideNext : paged.dir < 0 ? s.slidePrev : ""}`}>
          <div />
          {days.map((k) => (
            <button key={k} type="button" className={`${s.bare} ${s.dayhead} ${k === today ? s.today : ""}`} aria-label={`Open ${longDay(k)}${k === today ? ", today" : ""}`} onClick={() => switchView("day", k)}>
              {k === today && <Pin />}
              {shortWeekday(k)} <b>{dayNum(k)}</b>
            </button>
          ))}
          <div className={s.axis}>
            {HOURS.map((h, i) => (
              <span key={h} style={{ top: i * HR }}>
                {h % 12 || 12} {h < 12 ? "am" : "pm"}
              </span>
            ))}
          </div>
          {days.map((k) => (
            <DayColumn key={k} day={k} list={byDay.get(k)!} past={k < today} now={k === today ? now : null} onOpen={setDetailId} onSlot={(t) => openBook(k, t)} />
          ))}
        </div>
      </section>

      <section className={`panel ${s.dayPanel} ${view === "day" ? "" : s.panelOff}`} aria-label="Day agenda">
        <Strip days={days} day={day} counts={days.map((k) => byDay.get(k)!.length)} onPick={setPicked} />
        <Agenda key={week + day} list={byDay.get(day)!} now={day === today ? now : null} onOpen={setDetailId} />
      </section>

      <div className={s.legend} aria-label="Key">
        <span>
          <SiteIcon />
          Site visit
        </span>
        <span>
          <PeopleIcon />
          Office meeting
        </span>
        <span>Dashed border: done</span>
        <span className={s.hintfine}>Click an empty slot to book</span>
      </div>

      <DetailDialog m={detail} now={now} onClose={() => setDetailId(null)} onDone={markDone} onCancel={cancel} />
      <BookDialog draft={draft} leads={leads} projects={projects} meetings={meetings} now={now} onClose={() => setDraft(null)} onBook={book} />
    </div>
  );
}

function DayColumn({ day, list, past, now, onOpen, onSlot }: { day: string; list: MeetingRow[]; past: boolean; now: Date | null; onOpen: (id: string) => void; onSlot: (hhmm: string) => void }) {
  const lanes = meetingLanes(list);
  const nowY = now ? yAt(now) : -1;
  return (
    <div
      data-col={day}
      className={`${s.col} ${past ? s.past : ""}`}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("button")) return;
        onSlot(slotAt(e.clientY - e.currentTarget.getBoundingClientRect().top));
      }}
    >
      {list.map((m) => {
        const t = m.lead.temperature;
        const h = Math.max((m.durationMin / 60) * HR - 2, 30);
        const { lane, lanes: n } = lanes.get(m)!;
        // shortcut: meetings before 9 am are pinned to the top of the tape; widen H0/H1 if agencies book outside 9 to 9.
        const pos: React.CSSProperties = { top: Math.max(yAt(m.startsAt), 0), height: h, ...(n > 1 ? { left: `calc(4px + ${lane} * (100% - 8px) / ${n})`, width: `calc((100% - 8px) / ${n} - 2px)` } : {}) };
        const label = `${MEETING_TYPE_LABEL[m.type]} with ${m.lead.name}, ${TEMPERATURE_LABEL[t]}, ${m.lead.qualified ? "qualified" : "non-qualified"}, ${m.projectName}, ${fmtTime(m.startsAt)} to ${fmtTime(meetingEnd(m))}, ${where(m)}${m.doneAt ? ", done" : ""}`;
        return (
          <button key={m.id} type="button" data-mid={m.id} className={`${s.bare} ${s.mtg} ${m.doneAt ? s.done : ""}`} style={pos} aria-label={label} onClick={() => onOpen(m.id)}>
            {h < 45 ? (
              <span className={s.one}>
                <FlagIcon temperature={t} size={12} />
                <span>{fmtTime(m.startsAt)}</span>
                <strong>{m.lead.name}</strong>
              </span>
            ) : (
              <>
                <span className={s.t}>
                  {fmtTime(m.startsAt)}
                  <TempMark temperature={t} size={12} />
                </span>
                <span className={s.n}>
                  <TypeIcon type={m.type} />
                  {m.lead.name}
                </span>
                {h > 56 && <span className={s.p}>{m.projectName}</span>}
              </>
            )}
          </button>
        );
      })}
      {nowY >= 0 && nowY <= HR * (H1 - H0) && (
        <div className={s.now} style={{ top: nowY }} aria-hidden>
          <Pin />
        </div>
      )}
    </div>
  );
}

function Strip({ days, day, counts, onPick }: { days: string[]; day: string; counts: number[]; onPick: (k: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLSpanElement>(null);
  const glide = useRef(false);
  // The lime pin sits over the chosen day; it glides only when the user picks a day.
  useLayoutEffect(() => {
    const place = (animate: boolean) => {
      const b = ref.current?.querySelector<HTMLElement>("[aria-pressed=true]");
      const p = pin.current;
      if (!b || !p) return;
      if (!animate) p.style.transition = "none";
      p.style.setProperty("--x", `${b.offsetLeft + b.offsetWidth / 2}px`);
      if (!animate) {
        p.getBoundingClientRect();
        p.style.transition = "";
      }
    };
    place(glide.current);
    glide.current = false;
    const ro = new ResizeObserver(() => place(false));
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, [day, days]);
  const pick = (i: number, focus = false) => {
    const k = days[(i + 7) % 7];
    glide.current = true;
    onPick(k);
    if (focus) ref.current?.querySelectorAll<HTMLElement>("[data-day]")[(i + 7) % 7]?.focus();
  };
  return (
    <div
      ref={ref}
      className={s.strip}
      role="group"
      aria-label="Days of the week"
      onKeyDown={(e) => {
        const i = days.indexOf(day);
        const to = ({ ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: 6 } as Record<string, number>)[e.key];
        if (to == null) return;
        e.preventDefault();
        pick(to, true);
      }}
    >
      {days.map((k, i) => (
        <button key={k} type="button" data-day className={s.bare} aria-pressed={k === day} tabIndex={k === day ? 0 : -1} aria-label={`${longDay(k)}, ${counts[i]} ${counts[i] === 1 ? "meeting" : "meetings"}`} onClick={() => pick(i)}>
          <small>{shortWeekday(k)}</small>
          <b>{dayNum(k)}</b>
          <i>{counts[i] || "–"}</i>
        </button>
      ))}
      <span ref={pin} className={s.pin} aria-hidden>
        <Pin />
      </span>
    </div>
  );
}

function Agenda({ list, now, onOpen }: { list: MeetingRow[]; now: Date | null; onOpen: (id: string) => void }) {
  if (!list.length)
    return (
      <ul className={s.agenda}>
        <li className={`${s.empty} enter`}>No meetings this day. Book one with the button above.</li>
      </ul>
    );
  const rows = list.map((m, i) => (
    <li key={m.id} data-mid={m.id} className={`enter ${m.doneAt ? s.isdone : ""}`} style={{ animationDelay: `${Math.min(i, 6) * 40}ms` }}>
      <div className={s.when}>
        {fmtTime(m.startsAt)}
        <small>to {fmtTime(meetingEnd(m))}</small>
      </div>
      <div className={s.who}>
        <LeadSummary lead={m.lead} />
      </div>
      <div className={s.what}>
        <TypeIcon type={m.type} />
        <span>
          {MEETING_TYPE_LABEL[m.type]}
          {m.doneAt ? " · done" : ""}
          <small>{where(m)}</small>
        </span>
      </div>
      <div className={s.acts}>
        {m.doneAt ? (
          <>
            <span className={s.slot} />
            <WhatsAppButton lead={m.lead} />
            <span className={s.slot} />
          </>
        ) : (
          <>
            <CallButton lead={m.lead} />
            <WhatsAppButton lead={m.lead} />
            <button type="button" className="btn" onClick={() => onOpen(m.id)}>
              Details
            </button>
          </>
        )}
      </div>
    </li>
  ));
  // On today, a now rule sits on the tape between what is past and what is next.
  if (now) {
    const k = list.findIndex((m) => m.startsAt > now);
    rows.splice(k < 0 ? rows.length : k, 0, (
      <li key="now" className={s.nowrow}>
        <div className={s.when}>
          Now<span className={s.nt}>, {fmtTime(now)}</span>
          <Pin />
        </div>
        <i aria-hidden />
      </li>
    ));
  }
  return <ul className={s.agenda}>{rows}</ul>;
}
