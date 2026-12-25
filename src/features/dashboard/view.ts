import type { DashboardSummary, LeadRow } from "@/server/queries";
import { sameDay } from "@/server/domain/rules";
import { fmtLongDay, fmtRelativeDay, fmtTime, overdueText } from "@/server/domain/time";
import { STAGES, STAGE_LABEL, type Stage } from "@/server/domain/types";

/** Plain props for the dashboard's client view. Times are formatted here, in Karachi time, on the server. */

export interface DashLead {
  id: string;
  name: string;
  phoneIntl: string;
  projectName: string;
  temperature: LeadRow["temperature"];
  qualified: boolean;
  visited: boolean;
}

export interface DashView {
  date: string;
  overdue: number;
  hot: number;
  visitsToday: number;
  stages: { key: Stage; label: string; count: number }[];
  leadsByStage: Record<Stage, DashLead[]>;
  followUps: { id: string; what: string; when: string; late: boolean; lead: DashLead }[];
  activity: { id: string; leadId: string; name: string; text: string; time: string }[];
}

const lead = (l: DashLead): DashLead => ({ id: l.id, name: l.name, phoneIntl: l.phoneIntl, projectName: l.projectName, temperature: l.temperature, qualified: l.qualified, visited: l.visited });
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** "Just now", "11:20 am" today, else "Yesterday" or "Wed 23 Dec". */
export function activityTime(at: Date, now: Date) {
  if (+now - +at < 60_000) return "Just now";
  return sameDay(at, now) ? fmtTime(at) : fmtRelativeDay(at, now);
}

export function dashboardView(s: DashboardSummary, rows: LeadRow[], now: Date): DashView {
  const leadsByStage = Object.fromEntries(STAGES.map((st) => [st, rows.filter((r) => r.stage === st).map(lead)])) as Record<Stage, DashLead[]>;
  return {
    date: fmtLongDay(now).replace(" ", ", "), // "Friday, 25 December"
    overdue: s.overdue,
    hot: s.hot,
    visitsToday: s.visitsToday,
    stages: STAGES.map((key) => ({ key, label: STAGE_LABEL[key], count: s.stages[key] })),
    leadsByStage,
    followUps: s.followUpsToday.map((f) => {
      const late = f.bucket === "overdue";
      return { id: f.id, what: f.note, when: late ? overdueText(f.dueAt, now) : fmtTime(f.dueAt), late, lead: lead(f.lead) };
    }),
    activity: s.activity.map((a) => ({ id: a.id, leadId: a.lead.id, name: a.lead.name, text: a.sub ? `${a.text}, ${lowerFirst(a.sub)}` : a.text, time: activityTime(a.at, now) })),
  };
}
