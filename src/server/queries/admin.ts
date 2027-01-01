import "server-only";
import type { Ctx, Deps } from "../application/ports";
import { dayKey, displayPhone } from "../domain/rules";
import { karachiClock, karachiDate } from "../domain/time";
import { isClosed, STAGES, STAGE_LABEL, type Role, type Stage, type Temperature } from "../domain/types";

/**
 * Admin read models for owners and managers (agency-wide; agents are blocked by the /admin layout).
 * Computed from the in-memory store today; the same shapes can later be served by the Supabase RPCs.
 * A follow-up's / meeting's "agent" is its lead's assignedTo (they have no agent field of their own).
 */

const DAY = 864e5;
const since = (d: Date | undefined, from: Date) => !!d && +d >= +from;
// Start of the current week (Monday) and month, in Pakistan time.
const startOfWeek = (now: Date) => {
  const back = (karachiClock(now).weekday + 6) % 7; // Sun=6, Mon=0 …
  return karachiDate(dayKey(new Date(+now - back * DAY)), "00:00");
};
const startOfMonth = (now: Date) => karachiDate(`${dayKey(now).slice(0, 8)}01`, "00:00");

export interface AgentRow {
  id: string;
  name: string;
  role: Role;
  assigned: number;
  active: number;
  closedWon: number;
  conversion: number;
  followupsWeek: number;
  meetingsWeek: number;
  lastActiveAt: Date | null;
}
export interface AdminOverview {
  summary: { members: number; pipelineLeads: number; followupsThisWeek: number; meetingsThisWeek: number; conversionRate: number };
  agents: AgentRow[];
}

export async function adminOverview(deps: Deps, ctx: Ctx): Promise<AdminOverview> {
  const now = ctx.now;
  const wk = startOfWeek(now);
  const mo = startOfMonth(now);
  const users = await deps.db.list("users", ctx.agencyId);
  const leads = await deps.db.list("leads", ctx.agencyId);
  const followUps = await deps.db.list("followUps", ctx.agencyId);
  const meetings = await deps.db.list("meetings", ctx.agencyId);
  const agentOf = new Map(leads.map((l) => [l.id, l.assignedTo]));

  const lastAct = new Map<string, Date>();
  for (const a of await deps.db.list("activities", ctx.agencyId)) {
    const cur = lastAct.get(a.byUserId);
    if (!cur || +a.at > +cur) lastAct.set(a.byUserId, a.at);
  }

  const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : 0);
  const agents: AgentRow[] = users
    .map((u) => {
      const mine = leads.filter((l) => l.assignedTo === u.id);
      const closedWon = mine.filter((l) => l.stage === "closed_won").length;
      return {
        id: u.id,
        name: u.name,
        role: u.role,
        assigned: mine.length,
        active: mine.filter((l) => !isClosed(l.stage)).length,
        closedWon,
        conversion: pct(closedWon, mine.length),
        followupsWeek: followUps.filter((f) => agentOf.get(f.leadId) === u.id && since(f.doneAt, wk)).length,
        meetingsWeek: meetings.filter((m) => agentOf.get(m.leadId) === u.id && !m.cancelledAt && since(m.doneAt, wk)).length,
        lastActiveAt: lastAct.get(u.id) ?? null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const closedThisMonth = leads.filter((l) => l.stage === "closed_won" && since(l.stageReachedAt.closed_won, mo)).length;
  const createdThisMonth = leads.filter((l) => since(l.createdAt, mo)).length;

  return {
    summary: {
      members: users.length,
      pipelineLeads: leads.filter((l) => !isClosed(l.stage)).length,
      followupsThisWeek: followUps.filter((f) => since(f.doneAt, wk)).length,
      meetingsThisWeek: meetings.filter((m) => !m.cancelledAt && since(m.doneAt, wk)).length,
      conversionRate: pct(closedThisMonth, createdThisMonth),
    },
    agents,
  };
}

export interface AgentDetail {
  user: { id: string; name: string; role: Role; phone: string; email: string };
  stats: {
    leadsTotal: number;
    leadsMonth: number;
    followupsWeek: number;
    followupsMonth: number;
    meetingsWeek: number;
    meetingsMonth: number;
    closedMonth: number;
    closedAll: number;
    avgResponseMs: number | null;
  };
  pipeline: { stage: Stage; label: string; leads: { id: string; name: string; phone: string; project: string; temperature: Temperature; daysInStage: number; lastActivityAt: Date; stale: boolean }[] }[];
  activity: { id: string; kind: string; text: string; at: Date; leadId: string; leadName: string }[];
  followups: {
    completed: number;
    overdue: number;
    upcoming: number;
    onTimeRate: number | null;
    weekly: { label: string; completed: number }[];
    overdueList: { id: string; leadName: string; dueAt: Date; daysOverdue: number }[];
  };
  meetings: { completed: number; cancelled: number; scheduled: number; list: { id: string; at: Date; leadName: string; project: string; place: string; status: "completed" | "cancelled" | "scheduled" }[] };
}

export async function agentDetail(deps: Deps, ctx: Ctx, userId: string): Promise<AgentDetail | null> {
  const u = await deps.db.get("users", userId);
  if (!u || u.agencyId !== ctx.agencyId) return null;
  const now = ctx.now;
  const wk = startOfWeek(now);
  const mo = startOfMonth(now);

  const projectName = new Map((await deps.db.list("projects", ctx.agencyId)).map((p) => [p.id, p.name]));
  const leads = (await deps.db.list("leads", ctx.agencyId)).filter((l) => l.assignedTo === userId);
  const leadIds = new Set(leads.map((l) => l.id));
  const leadName = new Map(leads.map((l) => [l.id, l.name]));
  const followUps = (await deps.db.list("followUps", ctx.agencyId)).filter((f) => leadIds.has(f.leadId));
  const meetings = (await deps.db.list("meetings", ctx.agencyId)).filter((m) => leadIds.has(m.leadId));
  const activities = (await deps.db.list("activities", ctx.agencyId)).filter((a) => a.byUserId === userId || leadIds.has(a.leadId));

  // Average response time: lead created -> first non-"created" activity on that lead.
  const firstResponses: number[] = [];
  for (const l of leads) {
    const first = activities
      .filter((a) => a.leadId === l.id && a.kind !== "created" && +a.at > +l.createdAt)
      .sort((a, b) => +a.at - +b.at)[0];
    if (first) firstResponses.push(+first.at - +l.createdAt);
  }
  const avgResponseMs = firstResponses.length ? Math.round(firstResponses.reduce((s, n) => s + n, 0) / firstResponses.length) : null;

  const pipeline = STAGES.map((stage) => ({
    stage,
    label: STAGE_LABEL[stage],
    leads: leads
      .filter((l) => l.stage === stage)
      .map((l) => ({
        id: l.id,
        name: l.name,
        phone: displayPhone(l.phone),
        project: projectName.get(l.projectId) ?? "—",
        temperature: l.temperature,
        daysInStage: l.stageReachedAt[stage] ? Math.floor((+now - +l.stageReachedAt[stage]!) / DAY) : 0,
        lastActivityAt: l.lastActivityAt,
        stale: +now - +l.lastActivityAt > 3 * DAY,
      }))
      .sort((a, b) => +b.lastActivityAt - +a.lastActivityAt),
  })).filter((g) => g.leads.length > 0);

  const activity = activities
    .sort((a, b) => +b.at - +a.at)
    .slice(0, 200)
    .map((a) => ({ id: a.id, kind: a.kind, text: a.text, at: a.at, leadId: a.leadId, leadName: leadName.get(a.leadId) ?? "—" }));

  const completedFu = followUps.filter((f) => f.doneAt);
  const onTime = completedFu.filter((f) => f.doneAt && +f.doneAt <= +f.dueAt).length;
  const overdueFu = followUps.filter((f) => !f.doneAt && +f.dueAt < +now);
  const weekLabel = (t: number) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", day: "numeric", month: "short" }).format(new Date(t));
  const weekly = Array.from({ length: 6 }, (_, i) => {
    const start = +startOfWeek(now) - (5 - i) * 7 * DAY;
    const end = start + 7 * DAY;
    return { label: weekLabel(start), completed: completedFu.filter((f) => f.doneAt && +f.doneAt >= start && +f.doneAt < end).length };
  });

  const mlist = meetings
    .map((m) => ({
      id: m.id,
      at: m.startsAt,
      leadName: leadName.get(m.leadId) ?? "—",
      project: projectName.get(m.projectId) ?? "—",
      place: m.place === "office" ? "Provia office" : "Project site",
      status: (m.cancelledAt ? "cancelled" : m.doneAt ? "completed" : "scheduled") as "completed" | "cancelled" | "scheduled",
    }))
    .sort((a, b) => +b.at - +a.at);

  return {
    user: { id: u.id, name: u.name, role: u.role, phone: u.phone ? displayPhone(u.phone) : "—", email: u.email },
    stats: {
      leadsTotal: leads.length,
      leadsMonth: leads.filter((l) => since(l.createdAt, mo)).length,
      followupsWeek: completedFu.filter((f) => since(f.doneAt, wk)).length,
      followupsMonth: completedFu.filter((f) => since(f.doneAt, mo)).length,
      meetingsWeek: meetings.filter((m) => !m.cancelledAt && since(m.doneAt, wk)).length,
      meetingsMonth: meetings.filter((m) => !m.cancelledAt && since(m.doneAt, mo)).length,
      closedMonth: leads.filter((l) => l.stage === "closed_won" && since(l.stageReachedAt.closed_won, mo)).length,
      closedAll: leads.filter((l) => l.stage === "closed_won").length,
      avgResponseMs,
    },
    pipeline,
    activity,
    followups: {
      completed: completedFu.length,
      overdue: overdueFu.length,
      upcoming: followUps.filter((f) => !f.doneAt && +f.dueAt >= +now).length,
      onTimeRate: completedFu.length ? Math.round((onTime / completedFu.length) * 100) : null,
      weekly,
      overdueList: overdueFu
        .map((f) => ({ id: f.id, leadName: leadName.get(f.leadId) ?? "—", dueAt: f.dueAt, daysOverdue: Math.max(0, Math.floor((+now - +f.dueAt) / DAY)) }))
        .sort((a, b) => +a.dueAt - +b.dueAt),
    },
    meetings: {
      completed: mlist.filter((m) => m.status === "completed").length,
      cancelled: mlist.filter((m) => m.status === "cancelled").length,
      scheduled: mlist.filter((m) => m.status === "scheduled").length,
      list: mlist,
    },
  };
}
