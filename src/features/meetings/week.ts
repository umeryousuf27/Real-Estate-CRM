import { dayKey } from "@/server/domain/rules";
import { karachiClock, karachiDate } from "@/server/domain/time";

/**
 * Calendar maths for the Meetings screen. Days are Karachi day keys ("2026-12-21"); weeks start on Monday.
 * Key arithmetic is plain calendar arithmetic in UTC, so it never depends on the browser's zone.
 */

export const H0 = 9; // the hour tape runs 9 am to 9 pm
export const H1 = 21;
export const HR = 64; // px per hour

const KEY = /^\d{4}-\d{2}-\d{2}$/;
const utc = (key: string) => new Date(`${key}T00:00:00Z`);

export function addDays(key: string, n: number): string {
  const d = utc(key);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** The Monday of the week that holds this day. */
export const mondayOf = (key: string) => addDays(key, -((utc(key).getUTCDay() + 6) % 7));

/** The week in the URL, snapped to its Monday; this week when missing or malformed. */
export function parseWeek(param: string | string[] | undefined, now: Date): string {
  const v = typeof param === "string" && KEY.test(param) && !isNaN(+utc(param)) ? param : dayKey(now);
  return mondayOf(v);
}

export const weekDays = (week: string) => Array.from({ length: 7 }, (_, i) => addDays(week, i));

/** Start (inclusive) and end (exclusive) instants of the Karachi week. */
export const weekRange = (week: string) => ({ from: karachiDate(week, "00:00"), to: karachiDate(addDays(week, 7), "00:00") });

const fmt = (key: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...o }).format(utc(key));
/** "Mon" */
export const shortWeekday = (key: string) => fmt(key, { weekday: "short" });
/** "Monday 21 December" */
export const longDay = (key: string) => fmt(key, { weekday: "long", day: "numeric", month: "long" });
export const dayNum = (key: string) => utc(key).getUTCDate();

/** "21–27 December 2026", or "28 December – 3 January 2027" across months. */
export function rangeText(week: string): string {
  const end = addDays(week, 6);
  const month = (k: string) => fmt(k, { month: "long" });
  const year = end.slice(0, 4);
  return month(week) === month(end) ? `${dayNum(week)}–${dayNum(end)} ${month(end)} ${year}` : `${dayNum(week)} ${month(week)} – ${dayNum(end)} ${month(end)} ${year}`;
}

/** Pixels from the top of the tape (9 am) to this instant, in Karachi time. */
export function yAt(d: Date): number {
  const { hours, minutes } = karachiClock(d);
  return (hours + minutes / 60 - H0) * HR;
}

/** The half-hour slot under a click `y` px down a day column, as "hh:mm" (the last slot starts at 8 pm). */
export function slotAt(y: number): string {
  const mins = Math.min(Math.max(Math.floor((y / HR) * 2) * 30, 0), (H1 - H0 - 1) * 60);
  return `${String(H0 + Math.floor(mins / 60)).padStart(2, "0")}:${mins % 60 ? "30" : "00"}`;
}

/** The day the agenda lists when a week opens: today if it is in that week, else Monday. */
export const defaultDay = (week: string, today: string) => (weekDays(week).includes(today) ? today : week);
