import { TIME_ZONE, dayKey } from "./rules";

/** All display formatting happens in Pakistan time, whatever the server's clock zone. */
const parts = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, ...o }).format(d);

/** "3:40 pm" */
export const fmtTime = (d: Date) =>
  new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit" }).format(d).toLowerCase();

/** "Sat 26 Dec" */
export const fmtShortDay = (d: Date) => parts(d, { weekday: "short", day: "numeric", month: "short" });

/** "Saturday 26 December" */
export const fmtLongDay = (d: Date) => parts(d, { weekday: "long", day: "numeric", month: "long" });

/** "26 Dec" */
export const fmtDayMonth = (d: Date) => parts(d, { day: "numeric", month: "short" });

/** "Today", "Yesterday", "Tomorrow" or "Sat 26 Dec" */
export function fmtRelativeDay(d: Date, now: Date): string {
  const k = dayKey(d);
  if (k === dayKey(now)) return "Today";
  if (k === dayKey(new Date(+now - 864e5))) return "Yesterday";
  if (k === dayKey(new Date(+now + 864e5))) return "Tomorrow";
  return fmtShortDay(d);
}

/** "Sat 26 Dec, 11:00 am" */
export const fmtWhen = (d: Date, now: Date) => `${fmtRelativeDay(d, now)}, ${fmtTime(d)}`;

/** "12 min ago", "3 h ago", "Yesterday", "3 days ago" */
export function timeAgo(d: Date, now: Date): string {
  const m = Math.max(0, Math.round((+now - +d) / 60000));
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.floor(m / 60)} h ago`;
  if (m < 2880) return "Yesterday";
  return `${Math.floor(m / 1440)} days ago`;
}

/** "2 h overdue", "25 min overdue" */
export function overdueText(due: Date, now: Date): string {
  const m = Math.max(1, Math.round((+now - +due) / 60000));
  return m < 60 ? `${m} min overdue` : m < 1440 ? `${Math.floor(m / 60)} h overdue` : `${Math.floor(m / 1440)} d overdue`;
}

/** Wall-clock parts of a date in Pakistan time, for placing it on a tape or calendar. */
export function karachiClock(d: Date): { hours: number; minutes: number; weekday: number } {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, hour: "numeric", minute: "numeric", weekday: "short", hourCycle: "h23" }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? "0";
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { hours: +get("hour"), minutes: +get("minute"), weekday: wd };
}

/** The instant that is hh:mm on the given Pakistan day (Pakistan has no DST: UTC+5). */
export function karachiDate(day: string, hhmm: string): Date {
  return new Date(`${day}T${hhmm}:00+05:00`);
}
