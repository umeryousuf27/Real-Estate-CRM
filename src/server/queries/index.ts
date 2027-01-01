import "server-only";
import type { LeadFilters } from "@/contracts";
import { canSeeLead, visibleLeads } from "../application/access";
import type { Ctx, Deps } from "../application/ports";
import { dayKey, displayPhone, displayTemperature, followUpBucket, sameDay, stageIndex, type FollowUpBucket } from "../domain/rules";
import {
  isClosed,
  STAGES,
  type Activity,
  type FollowUp,
  type FollowUpType,
  type Lead,
  type Meeting,
  type Outcome,
  type Role,
  type Stage,
  type Temperature,
} from "../domain/types";

/**
 * Read models for screens. Pages call these directly (no HTTP hop); REST GET handlers return the same shapes.
 * Visibility is applied here too: agents only ever see their own leads.
 */

export interface LeadSummary {
  id: string;
  name: string;
  phone: string; // "0345 555 0163"
  phoneIntl: string; // "923455550163"
  projectId: string;
  projectName: string;
  stage: Stage;
  temperature: Temperature; // display temperature (hot after a visit)
  visited: boolean;
}

export interface LeadRow extends LeadSummary {
  source: Lead["source"];
  assignedTo: string;
  agentName: string;
  lastActivityAt: Date;
  createdAt: Date;
}

async function names(deps: Deps, ctx: Ctx) {
  const [projectList, userList] = await Promise.all([deps.db.list("projects", ctx.agencyId), deps.db.list("users", ctx.agencyId)]);
  const projects = new Map(projectList.map((p) => [p.id, p.name]));
  const users = new Map(userList.map((u) => [u.id, u.name]));
  return { project: (id: string) => projects.get(id) ?? "Unknown project", user: (id: string) => users.get(id) ?? "Unknown" };
}

export function toSummary(lead: Lead, projectName: string): LeadSummary {
  return {
    id: lead.id,
    name: lead.name,
    phone: displayPhone(lead.phone),
    phoneIntl: lead.phone,
    projectId: lead.projectId,
    projectName,
    stage: lead.stage,
    temperature: displayTemperature(lead),
    visited: lead.visited,
  };
}

export async function leadRows(deps: Deps, ctx: Ctx, f: Partial<LeadFilters> = {}): Promise<LeadRow[]> {
  const n = await names(deps, ctx);
  const q = f.q?.toLowerCase().trim();
  const digits = q?.replace(/\D/g, "");
  const rows = (await visibleLeads(deps, ctx))
    .filter(
      (l) =>
        (!q || l.name.toLowerCase().includes(q) || (!!digits && (l.phone.includes(digits) || displayPhone(l.phone).replace(/\D/g, "").includes(digits)))) &&
        (!f.stage || l.stage === f.stage) &&
        (!f.projectId || l.projectId === f.projectId) &&
        (!f.source || l.source === f.source) &&
        (!f.temperature || displayTemperature(l) === f.temperature),
    )
    .map((l) => ({ ...toSummary(l, n.project(l.projectId)), source: l.source, assignedTo: l.assignedTo, agentName: n.user(l.assignedTo), lastActivityAt: l.lastActivityAt, createdAt: l.createdAt }));
  const dir = f.dir === "desc" ? -1 : 1;
  const sort = f.sort ?? "recent";
  const cmp: Record<string, (a: LeadRow, b: LeadRow) => number> = {
    name: (a, b) => a.name.localeCompare(b.name),
    stage: (a, b) => stageIndex(a.stage) - stageIndex(b.stage) || +b.lastActivityAt - +a.lastActivityAt,
    recent: (a, b) => +b.lastActivityAt - +a.lastActivityAt,
  };
  return rows.sort((a, b) => cmp[sort](a, b) * dir);
}

export async function stageCounts(deps: Deps, ctx: Ctx): Promise<Record<Stage, number>> {
  const out = Object.fromEntries(STAGES.map((s) => [s, 0])) as Record<Stage, number>;
  (await visibleLeads(deps, ctx)).forEach((l) => out[l.stage]++);
  return out;
}

export interface FollowUpRow {
  id: string;
  type: FollowUpType;
  note: string;
  dueAt: Date;
  doneAt?: Date;
  outcome?: Outcome;
  doneNote?: string;
  meetingId?: string;
  bucket: FollowUpBucket | null;
  lead: LeadSummary;
}

async function followUpRows(deps: Deps, ctx: Ctx, filter: (f: FollowUp) => boolean = () => true): Promise<FollowUpRow[]> {
  const n = await names(deps, ctx);
  const leads = new Map((await visibleLeads(deps, ctx)).map((l) => [l.id, l]));
  return (await deps.db.list("followUps", ctx.agencyId))
    .filter((f) => leads.has(f.leadId) && filter(f))
    .map((f) => {
      const lead = leads.get(f.leadId)!;
      return { id: f.id, type: f.type, note: f.note, dueAt: f.dueAt, doneAt: f.doneAt, outcome: f.outcome, doneNote: f.doneNote, meetingId: f.meetingId, bucket: followUpBucket(f, ctx.now), lead: toSummary(lead, n.project(lead.projectId)) };
    });
}

export interface FollowUpBoard {
  overdue: FollowUpRow[];
  today: FollowUpRow[];
  upcoming: FollowUpRow[];
  done: FollowUpRow[];
  /** Visited leads, not closed, with no open follow-up: they need a next step. */
  visitedNothingBooked: LeadSummary[];
}

export async function followUpBoard(deps: Deps, ctx: Ctx): Promise<FollowUpBoard> {
  const rows = await followUpRows(deps, ctx);
  const by = (b: FollowUpBucket) => rows.filter((r) => r.bucket === b);
  const n = await names(deps, ctx);
  const open = new Set(rows.filter((r) => !r.doneAt).map((r) => r.lead.id));
  return {
    overdue: by("overdue").sort((a, b) => +a.dueAt - +b.dueAt),
    today: by("today").sort((a, b) => +a.dueAt - +b.dueAt),
    upcoming: by("upcoming").sort((a, b) => +a.dueAt - +b.dueAt),
    done: by("done").sort((a, b) => +b.doneAt! - +a.doneAt!),
    visitedNothingBooked: (await visibleLeads(deps, ctx))
      .filter((l) => l.visited && !isClosed(l.stage) && !open.has(l.id))
      .map((l) => toSummary(l, n.project(l.projectId))),
  };
}

export interface MeetingRow {
  id: string;
  type: Meeting["type"];
  place: Meeting["place"];
  projectName: string;
  startsAt: Date;
  durationMin: number;
  doneAt?: Date;
  lead: LeadSummary;
}

export async function meetingsBetween(deps: Deps, ctx: Ctx, from: Date, to: Date): Promise<MeetingRow[]> {
  const n = await names(deps, ctx);
  const leads = new Map((await visibleLeads(deps, ctx)).map((l) => [l.id, l]));
  return (await deps.db.list("meetings", ctx.agencyId))
    .filter((m) => !m.cancelledAt && leads.has(m.leadId) && m.startsAt >= from && m.startsAt < to)
    .sort((a, b) => +a.startsAt - +b.startsAt)
    .map((m) => {
      const lead = leads.get(m.leadId)!;
      return { id: m.id, type: m.type, place: m.place, projectName: n.project(m.projectId), startsAt: m.startsAt, durationMin: m.durationMin, doneAt: m.doneAt, lead: toSummary(lead, n.project(lead.projectId)) };
    });
}

export interface ActivityRow extends Pick<Activity, "id" | "kind" | "text" | "sub" | "at"> {
  byName: string;
  lead: Pick<LeadSummary, "id" | "name">;
}

export async function recentActivity(deps: Deps, ctx: Ctx, limit = 10, leadId?: string): Promise<ActivityRow[]> {
  const n = await names(deps, ctx);
  const leads = new Map((await visibleLeads(deps, ctx)).map((l) => [l.id, l]));
  return (await deps.db.list("activities", ctx.agencyId))
    .filter((a) => leads.has(a.leadId) && (!leadId || a.leadId === leadId))
    .sort((a, b) => +b.at - +a.at)
    .slice(0, limit)
    .map((a) => ({ id: a.id, kind: a.kind, text: a.text, sub: a.sub, at: a.at, byName: n.user(a.byUserId), lead: { id: a.leadId, name: leads.get(a.leadId)!.name } }));
}

export interface LeadDetail {
  lead: LeadRow & {
    email?: string;
    storedTemperature: Temperature;
    propertyType?: Lead["propertyType"];
    sizeValue?: number;
    sizeUnit?: Lead["sizeUnit"];
    purpose?: Lead["purpose"];
    budgetMinLakh?: number;
    budgetMaxLakh?: number;
    otherRequirements?: string;
    stageReachedAt: Lead["stageReachedAt"];
  };
  followUps: FollowUpRow[];
  meetings: MeetingRow[];
  activity: ActivityRow[];
  notes: { id: string; body: string; at: Date; byName: string }[];
  nextFollowUp?: FollowUpRow;
}

export async function leadDetail(deps: Deps, ctx: Ctx, id: string): Promise<LeadDetail | null> {
  const lead = await deps.db.get("leads", id);
  if (!lead || !canSeeLead(ctx, lead)) return null;
  const n = await names(deps, ctx);
  const followUps = (await followUpRows(deps, ctx, (f) => f.leadId === id)).sort((a, b) => +b.dueAt - +a.dueAt);
  const open = followUps.filter((f) => !f.doneAt).sort((a, b) => +a.dueAt - +b.dueAt);
  const meetings = (await deps.db.list("meetings", ctx.agencyId))
    .filter((m) => m.leadId === id && !m.cancelledAt)
    .sort((a, b) => +b.startsAt - +a.startsAt)
    .map((m) => ({ id: m.id, type: m.type, place: m.place, projectName: n.project(m.projectId), startsAt: m.startsAt, durationMin: m.durationMin, doneAt: m.doneAt, lead: toSummary(lead, n.project(lead.projectId)) }));
  const notes = (await deps.db.list("notes", ctx.agencyId))
    .filter((x) => x.leadId === id)
    .sort((a, b) => +b.at - +a.at)
    .map((x) => ({ id: x.id, body: x.body, at: x.at, byName: n.user(x.byUserId) }));
  return {
    lead: {
      ...toSummary(lead, n.project(lead.projectId)),
      source: lead.source,
      assignedTo: lead.assignedTo,
      agentName: n.user(lead.assignedTo),
      lastActivityAt: lead.lastActivityAt,
      createdAt: lead.createdAt,
      email: lead.email,
      storedTemperature: lead.temperature,
      propertyType: lead.propertyType,
      sizeValue: lead.sizeValue,
      sizeUnit: lead.sizeUnit,
      purpose: lead.purpose,
      budgetMinLakh: lead.budgetMinLakh,
      budgetMaxLakh: lead.budgetMaxLakh,
      otherRequirements: lead.otherRequirements,
      stageReachedAt: lead.stageReachedAt,
    },
    followUps,
    meetings,
    activity: await recentActivity(deps, ctx, 200, id),
    notes,
    nextFollowUp: open[0],
  };
}

export interface DashboardSummary {
  overdue: number;
  hot: number;
  visitsToday: number;
  stages: Record<Stage, number>;
  followUpsToday: FollowUpRow[]; // overdue first, then later today
  activity: ActivityRow[];
}

export async function dashboardSummary(deps: Deps, ctx: Ctx): Promise<DashboardSummary> {
  const board = await followUpBoard(deps, ctx);
  const leads = await visibleLeads(deps, ctx);
  const visible = new Set(leads.map((l) => l.id));
  const meetings = await deps.db.list("meetings", ctx.agencyId);
  return {
    overdue: board.overdue.length,
    hot: leads.filter((l) => displayTemperature(l) === "hot").length,
    visitsToday: meetings.filter((m) => m.type === "visit" && !m.cancelledAt && visible.has(m.leadId) && sameDay(m.startsAt, ctx.now)).length,
    stages: await stageCounts(deps, ctx),
    followUpsToday: [...board.overdue, ...board.today],
    activity: await recentActivity(deps, ctx, 10),
  };
}

export interface ProjectRow {
  id: string;
  name: string;
  unitsTotal: number;
  unitsAvailable: number;
  unitsSold: number;
  members: { id: string; name: string }[];
  leadCount: number;
}

/** Inventory board: each project with its units and the team working on it. All roles can view; agents' leadCount counts only their own leads. */
export async function projectRows(deps: Deps, ctx: Ctx): Promise<ProjectRow[]> {
  const users = new Map((await deps.db.list("users", ctx.agencyId)).map((u) => [u.id, u.name]));
  const leads = await visibleLeads(deps, ctx);
  return (await deps.db.list("projects", ctx.agencyId))
    .map((p) => {
      const total = p.unitsTotal ?? 0;
      const available = Math.min(p.unitsAvailable ?? 0, total);
      return {
        id: p.id,
        name: p.name,
        unitsTotal: total,
        unitsAvailable: available,
        unitsSold: Math.max(0, total - available),
        members: (p.memberIds ?? []).filter((id) => users.has(id)).map((id) => ({ id, name: users.get(id)! })),
        leadCount: leads.filter((l) => l.projectId === p.id).length,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export interface SettingsView {
  me: { name: string; email: string; phone: string; role: Role };
  agency: { name: string; phone: string };
  team: { id: string; name: string; email: string; role: Role; leadCount: number }[];
  canEditAgency: boolean;
}

/** The settings screen: the signed-in user, their agency, and the whole team with lead counts. */
export async function settingsView(deps: Deps, ctx: Ctx): Promise<SettingsView> {
  const agency = await deps.db.get("agencies", ctx.agencyId);
  const me = await deps.db.get("users", ctx.userId);
  const leads = await deps.db.list("leads", ctx.agencyId);
  const team = (await deps.db.list("users", ctx.agencyId))
    .map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, leadCount: leads.filter((l) => l.assignedTo === u.id).length }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return {
    me: { name: me?.name ?? "", email: me?.email ?? "", phone: me?.phone ? displayPhone(me.phone) : "", role: ctx.role },
    agency: { name: agency?.name ?? "", phone: agency ? displayPhone(agency.phone) : "" },
    team,
    canEditAgency: ctx.role === "owner",
  };
}

export async function selectOptions(deps: Deps, ctx: Ctx) {
  return {
    projects: (await deps.db.list("projects", ctx.agencyId)).map((p) => ({ id: p.id, name: p.name })).sort((a, b) => a.name.localeCompare(b.name)),
    team: (await deps.db.list("users", ctx.agencyId))
      .map((u) => ({ id: u.id, name: u.name, role: u.role }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/**
 * Fire every agency table in one parallel batch to warm PgStore's per-request read cache, so the read
 * models below resolve from cache instead of paying a separate DB round-trip each. Called once per request
 * (the app layout). Harmless with the in-memory store. Results are ignored; the cache is the point.
 */
export async function prewarm(deps: Deps, ctx: Ctx): Promise<void> {
  await Promise.all([
    deps.db.get("agencies", ctx.agencyId),
    deps.db.get("users", ctx.userId),
    deps.db.list("users", ctx.agencyId),
    deps.db.list("projects", ctx.agencyId),
    deps.db.list("leads", ctx.agencyId),
    deps.db.list("followUps", ctx.agencyId),
    deps.db.list("meetings", ctx.agencyId),
    deps.db.list("activities", ctx.agencyId),
    deps.db.list("notes", ctx.agencyId),
  ]);
}

export { dayKey };
