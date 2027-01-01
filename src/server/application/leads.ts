import type { LeadInput } from "@/contracts";
import { fail, ok, type Result } from "../domain/result";
import { displayPhone, normalizePhone, stageIndex } from "../domain/rules";
import { isClosed, STAGE_LABEL, STAGES, TEMPERATURE_LABEL, type Activity, type Lead, type Stage, type Temperature } from "../domain/types";
import { canSeeLead, loadLead } from "./access";
import type { Ctx, Deps, Tx } from "./ports";

export interface Changed<T> {
  value: T;
  undoId: string;
}

export function activity(deps: Deps, ctx: Ctx, leadId: string, kind: Activity["kind"], text: string, sub?: string): Activity {
  return { id: deps.db.newId(), agencyId: ctx.agencyId, leadId, kind, text, sub, at: ctx.now, byUserId: ctx.userId };
}

/** Moving forward stamps every stage passed through; moving back clears the stages ahead. */
export function withStage(lead: Lead, stage: Stage, now: Date): Lead {
  const reached = { ...lead.stageReachedAt };
  // closed_won / closed_lost are alternative end states, reached after the four active stages — never stamped as passed-through.
  const terminal = isClosed(stage);
  const to = terminal ? stageIndex("visit_scheduled") : stageIndex(stage);
  STAGES.forEach((s, i) => {
    if (isClosed(s)) {
      delete reached[s];
      return;
    }
    if (i <= to && !reached[s]) reached[s] = now;
    if (i > to) delete reached[s];
  });
  if (terminal) reached[stage] = now;
  return { ...lead, stage, stageReachedAt: reached, lastActivityAt: now };
}

async function validateLead(deps: Deps, ctx: Ctx, input: LeadInput, exceptId?: string): Promise<Result<{ phone: string; assignedTo: string }>> {
  const phone = normalizePhone(input.phone);
  if (!phone) return fail("validation", "Check the mobile number", { phone: "Enter a mobile number like 300 1234567" });
  const project = await deps.db.get("projects", input.projectId);
  if (!project || project.agencyId !== ctx.agencyId)
    return fail("validation", "Choose a project", { projectId: "Choose the project the lead is asking about" });
  const dupe = (await deps.db.list("leads", ctx.agencyId)).find((l) => l.phone === phone && l.id !== exceptId);
  if (dupe)
    return fail("conflict", "This number is already on a lead", {
      phone: canSeeLead(ctx, dupe) ? `This number is already on ${dupe.name}'s lead` : "This number is already on another agent's lead",
    });
  // Agents always own the leads they add; owners and managers may assign anyone in the agency.
  let assignedTo = ctx.userId;
  if (ctx.role !== "agent" && input.assignedTo) {
    const agent = await deps.db.get("users", input.assignedTo);
    if (!agent || agent.agencyId !== ctx.agencyId) return fail("validation", "Choose an agent", { assignedTo: "Choose an agent in your agency" });
    assignedTo = agent.id;
  }
  return ok({ phone, assignedTo });
}

export async function createLead(deps: Deps, ctx: Ctx, input: LeadInput): Promise<Result<Changed<Lead>>> {
  const v = await validateLead(deps, ctx, input);
  if (!v.ok) return v;
  const base: Lead = {
    id: deps.db.newId(),
    agencyId: ctx.agencyId,
    name: input.name,
    phone: v.value.phone,
    email: input.email || undefined,
    projectId: input.projectId,
    stage: "new",
    temperature: input.temperature,
    visited: false,
    source: input.source,
    assignedTo: v.value.assignedTo,
    propertyType: input.propertyType,
    sizeValue: input.sizeValue,
    sizeUnit: input.sizeValue ? input.sizeUnit : undefined,
    purpose: input.purpose,
    budgetMinLakh: input.budgetMinLakh,
    budgetMaxLakh: input.budgetMaxLakh,
    otherRequirements: input.otherRequirements,
    stageReachedAt: {},
    createdAt: ctx.now,
    lastActivityAt: ctx.now,
  };
  const lead = withStage(base, input.stage, ctx.now);
  const agent = await deps.db.get("users", lead.assignedTo);
  const { value, undoId } = await deps.db.transaction(ctx.agencyId, (tx) => {
    tx.put("leads", lead);
    tx.put("activities", activity(deps, ctx, lead.id, "created", `Lead created from ${sourceText(lead)}`, agent ? `Assigned to ${agent.name}` : undefined));
    return lead;
  });
  return ok({ value, undoId });
}

const sourceText = (l: Lead) => ({ meta_ad: "Meta ad", whatsapp: "WhatsApp", referral: "a referral", walk_in: "a walk-in" })[l.source];

export async function updateLead(deps: Deps, ctx: Ctx, id: string, input: LeadInput): Promise<Result<Changed<Lead>>> {
  const found = await loadLead(deps, ctx, id);
  if (!found.ok) return found;
  const v = await validateLead(deps, ctx, input, id);
  if (!v.ok) return v;
  const old = found.value;
  // After a site visit the lead is hot; the stored temperature can't be changed away from it.
  const temperature = old.visited ? old.temperature : input.temperature;
  let lead: Lead = {
    ...old,
    name: input.name,
    phone: v.value.phone,
    email: input.email || undefined,
    projectId: input.projectId,
    source: input.source,
    assignedTo: ctx.role === "agent" ? old.assignedTo : v.value.assignedTo,
    temperature,
    propertyType: input.propertyType,
    sizeValue: input.sizeValue,
    sizeUnit: input.sizeValue ? input.sizeUnit : undefined,
    purpose: input.purpose,
    budgetMinLakh: input.budgetMinLakh,
    budgetMaxLakh: input.budgetMaxLakh,
    otherRequirements: input.otherRequirements,
    lastActivityAt: ctx.now,
  };
  if (input.stage !== old.stage) lead = withStage(lead, input.stage, ctx.now);
  const { value, undoId } = await deps.db.transaction(ctx.agencyId, (tx) => {
    tx.put("leads", lead);
    tx.put("activities", activity(deps, ctx, lead.id, "updated", "Lead details updated"));
    if (input.stage !== old.stage) tx.put("activities", activity(deps, ctx, lead.id, "stage", `Moved to ${STAGE_LABEL[input.stage]}`));
    return lead;
  });
  return ok({ value, undoId });
}

function moveIn(deps: Deps, ctx: Ctx, tx: Tx, lead: Lead, stage: Stage): Lead {
  const moved = withStage(lead, stage, ctx.now);
  tx.put("leads", moved);
  tx.put("activities", activity(deps, ctx, lead.id, "stage", `Moved to ${STAGE_LABEL[stage]}`));
  return moved;
}

export async function moveLeadStage(deps: Deps, ctx: Ctx, id: string, stage: Stage): Promise<Result<Changed<Lead>>> {
  const found = await loadLead(deps, ctx, id);
  if (!found.ok) return found;
  if (found.value.stage === stage) return fail("validation", `The lead is already in ${STAGE_LABEL[stage]}`);
  return ok(await deps.db.transaction(ctx.agencyId, (tx) => moveIn(deps, ctx, tx, found.value, stage)));
}

export async function bulkMoveStage(deps: Deps, ctx: Ctx, ids: string[], stage: Stage): Promise<Result<Changed<{ moved: number }>>> {
  const leads = (await Promise.all(ids.map((id) => deps.db.get("leads", id)))).filter((l): l is Lead => !!l && canSeeLead(ctx, l));
  if (leads.length !== ids.length) return fail("not_found", "Some of those leads don't exist or aren't assigned to you");
  const toMove = leads.filter((l) => l.stage !== stage);
  return ok(
    await deps.db.transaction(ctx.agencyId, (tx) => {
      toMove.forEach((l) => moveIn(deps, ctx, tx, l, stage));
      return { moved: toMove.length };
    }),
  );
}

/** Marks the site visit done: the lead becomes hot and is at least at Visit scheduled. */
export function visitDoneIn(deps: Deps, ctx: Ctx, tx: Tx, lead: Lead, where: string): Lead {
  let next: Lead = { ...lead, visited: true, lastActivityAt: ctx.now };
  if (stageIndex(lead.stage) < stageIndex("visit_scheduled")) next = withStage(next, "visit_scheduled", ctx.now);
  tx.put("leads", next);
  tx.put("activities", activity(deps, ctx, lead.id, "visit_done", `Site visit done at ${where}, now hot`));
  return next;
}

export async function markVisitDone(deps: Deps, ctx: Ctx, id: string): Promise<Result<Changed<Lead>>> {
  const found = await loadLead(deps, ctx, id);
  if (!found.ok) return found;
  const lead = found.value;
  const project = await deps.db.get("projects", lead.projectId);
  // The open visit on the calendar, if any, is the one that happened. Read it (and its follow-up) before the transaction.
  const open = (await deps.db.list("meetings", ctx.agencyId))
    .filter((m) => m.leadId === lead.id && m.type === "visit" && !m.doneAt && !m.cancelledAt)
    .sort((a, b) => +a.startsAt - +b.startsAt)[0];
  const openFu = open?.followUpId ? await deps.db.get("followUps", open.followUpId) : undefined;
  return ok(
    await deps.db.transaction(ctx.agencyId, (tx) => {
      if (open) {
        tx.put("meetings", { ...open, doneAt: ctx.now });
        if (openFu && !openFu.doneAt) tx.put("followUps", { ...openFu, doneAt: ctx.now, doneNote: "Visit done" });
      }
      return visitDoneIn(deps, ctx, tx, lead, project?.name ?? "the site");
    }),
  );
}

export async function setTemperature(deps: Deps, ctx: Ctx, id: string, temperature: Temperature): Promise<Result<Changed<Lead>>> {
  const found = await loadLead(deps, ctx, id);
  if (!found.ok) return found;
  if (found.value.visited) return fail("conflict", "This lead is hot since the site visit");
  if (found.value.temperature === temperature) return fail("validation", `The lead is already ${TEMPERATURE_LABEL[temperature]}`);
  return ok(
    await deps.db.transaction(ctx.agencyId, (tx) => {
      const lead = { ...found.value, temperature, lastActivityAt: ctx.now };
      tx.put("leads", lead);
      tx.put("activities", activity(deps, ctx, lead.id, "temperature", `Temperature set to ${TEMPERATURE_LABEL[temperature]}`));
      return lead;
    }),
  );
}

/** Owners and managers only (as RLS). Removes the lead's follow-ups, meetings, notes and activity too, like the database cascade. */
export async function deleteLead(deps: Deps, ctx: Ctx, id: string): Promise<Result<Changed<{ name: string }>>> {
  const found = await loadLead(deps, ctx, id);
  if (!found.ok) return found;
  if (ctx.role === "agent") return fail("forbidden", "Only owners and managers can delete leads");
  // Gather the lead's related rows before the transaction, then remove them like the database cascade.
  const related = await Promise.all(
    (["followUps", "meetings", "notes", "activities"] as const).map(async (t) => ({ t, ids: (await deps.db.list(t, ctx.agencyId)).filter((r) => r.leadId === id).map((r) => r.id) })),
  );
  return ok(
    await deps.db.transaction(ctx.agencyId, (tx) => {
      for (const { t, ids } of related) ids.forEach((rid) => tx.remove(t, rid));
      tx.remove("leads", id);
      return { name: found.value.name };
    }),
  );
}

export async function addNote(deps: Deps, ctx: Ctx, leadId: string, body: string) {
  const found = await loadLead(deps, ctx, leadId);
  if (!found.ok) return found;
  return ok(
    await deps.db.transaction(ctx.agencyId, (tx) => {
      const note = { id: deps.db.newId(), agencyId: ctx.agencyId, leadId, body, at: ctx.now, byUserId: ctx.userId };
      tx.put("notes", note);
      tx.put("leads", { ...found.value, lastActivityAt: ctx.now });
      return note;
    }),
  );
}

/** For the duplicate warning on the lead form. Agents learn only that another agent has the number. */
export async function checkPhone(deps: Deps, ctx: Ctx, phone: string, exceptId?: string) {
  const intl = normalizePhone(phone);
  if (!intl) return ok(null);
  const dupe = (await deps.db.list("leads", ctx.agencyId)).find((l) => l.phone === intl && l.id !== exceptId);
  if (!dupe) return ok(null);
  return ok(canSeeLead(ctx, dupe) ? { id: dupe.id, name: dupe.name, phone: displayPhone(dupe.phone), visible: true } : { visible: false });
}
