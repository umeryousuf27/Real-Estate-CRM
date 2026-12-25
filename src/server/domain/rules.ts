import type { FollowUp, Lead, Meeting, Stage, Temperature } from "./types";
import { STAGES } from "./types";

/** A confirmed site visit makes the lead hot, whatever temperature was set before. */
export const displayTemperature = (lead: Pick<Lead, "visited" | "temperature">): Temperature =>
  lead.visited ? "hot" : lead.temperature;

export const stageIndex = (s: Stage) => STAGES.indexOf(s);

/** Pakistani mobile: 3xx xxxxxxx, with or without a leading 0 or +92. Returns 92XXXXXXXXXX or null. */
export function normalizePhone(input: string): string | null {
  let d = input.replace(/\D/g, "");
  if (d.startsWith("92")) d = d.slice(2);
  if (d.startsWith("0")) d = d.slice(1);
  return /^3\d{9}$/.test(d) ? `92${d}` : null;
}

/** 923455550163 -> "0345 555 0163" */
export function displayPhone(intl: string): string {
  const d = intl.startsWith("92") ? "0" + intl.slice(2) : intl;
  return d.length === 11 ? `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}` : d;
}

/** 80 -> "80 lakh", 120 -> "1.2 crore" */
export function formatLakh(n: number): string {
  return n >= 100 ? `${+(n / 100).toFixed(2)} crore` : `${+n.toFixed(2)} lakh`;
}

export function formatBudget(min?: number, max?: number): string | null {
  if (min != null && max != null) return `${formatLakh(min)} – ${formatLakh(max)}`;
  if (min != null) return `From ${formatLakh(min)}`;
  if (max != null) return `Up to ${formatLakh(max)}`;
  return null;
}

export type FollowUpBucket = "overdue" | "today" | "upcoming" | "done";

/** Day keys are compared in Pakistan time so "today" means the agent's day. */
export const TIME_ZONE = "Asia/Karachi";
export function dayKey(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
export const sameDay = (a: Date, b: Date) => dayKey(a) === dayKey(b);

export function followUpBucket(f: Pick<FollowUp, "dueAt" | "doneAt">, now: Date): FollowUpBucket | null {
  if (f.doneAt) return sameDay(f.doneAt, now) ? "done" : null;
  if (f.dueAt < now) return "overdue";
  return sameDay(f.dueAt, now) ? "today" : "upcoming";
}

export const meetingEnd = (m: Pick<Meeting, "startsAt" | "durationMin">) => new Date(+m.startsAt + m.durationMin * 60000);
export const meetingsOverlap = (a: Pick<Meeting, "startsAt" | "durationMin">, b: Pick<Meeting, "startsAt" | "durationMin">) =>
  a.startsAt < meetingEnd(b) && b.startsAt < meetingEnd(a);

/** Each meeting takes the first free lane in its cluster of overlaps; the cluster's lane count splits the width. */
export function meetingLanes<T extends Pick<Meeting, "startsAt" | "durationMin">>(list: T[]): Map<T, { lane: number; lanes: number }> {
  const out = new Map<T, { lane: number; lanes: number }>();
  const sorted = [...list].sort((a, b) => +a.startsAt - +b.startsAt);
  let cluster: T[] = [];
  let lanes: number[] = [];
  let clusterEnd = 0;
  const flush = () => {
    cluster.forEach((m) => (out.get(m)!.lanes = lanes.length));
    cluster = [];
    lanes = [];
  };
  for (const m of sorted) {
    if (cluster.length && +m.startsAt >= clusterEnd) flush();
    let i = lanes.findIndex((e) => e <= +m.startsAt);
    if (i < 0) {
      i = lanes.length;
      lanes.push(0);
    }
    lanes[i] = +meetingEnd(m);
    out.set(m, { lane: i, lanes: 1 });
    cluster.push(m);
    clusterEnd = Math.max(clusterEnd, +meetingEnd(m));
  }
  flush();
  return out;
}
