import { dayKey } from "@/server/domain/rules";
import { karachiClock, karachiDate } from "@/server/domain/time";

/** The day tape runs 9 am to 9 pm, Karachi time. */
export const TAPE_START = 9 * 60;
export const TAPE_SPAN = 12 * 60;
export const TAPE_HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];

/** Where a moment sits on the day tape, 0 to 100 (%). */
export function tapePos(d: Date): number {
  const { hours, minutes } = karachiClock(d);
  return Math.max(0, Math.min(100, ((hours * 60 + minutes - TAPE_START) / TAPE_SPAN) * 100));
}

/** Flags closer than 30px alternate between two heights: 1 is raised. `xs` are sorted tape positions in %. */
export function tapeLifts(xs: number[], width: number): number[] {
  let last = -1e3;
  let lift = 0;
  return xs.map((x) => {
    lift = ((x - last) / 100) * width < 30 ? 1 - lift : 0;
    last = x;
    return lift;
  });
}

export const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;

/** The Karachi day key `days` after now, e.g. "2026-12-27". */
export const dayAfter = (now: Date, days: number) => dayKey(new Date(+now + days * 864e5));

export type NextChoice = "2d" | "1d" | "pick" | "none";

/** The next follow-up's time from the dialog: tomorrow or in 2 days at the chosen time, or a picked date. Null if none or incomplete. */
export function nextDue(choice: NextChoice, now: Date, date: string, time: string): Date | null {
  if (choice === "none") return null;
  const day = choice === "pick" ? date : dayAfter(now, choice === "1d" ? 1 : 2);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const d = karachiDate(day, time);
  return Number.isNaN(+d) ? null : d;
}
