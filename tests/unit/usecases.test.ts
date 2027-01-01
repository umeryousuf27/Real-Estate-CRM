import { describe, expect, it } from "vitest";
import { leadInput, projectInput } from "@/contracts";
import { createProject, updateProject } from "@/server/application/projects";
import { updateAgency, updateProfile } from "@/server/application/settings";
import { createAgencyWithOwner, signIn, undoChange } from "@/server/application/auth";
import { bulkMoveStage, checkPhone, createLead, deleteLead, markVisitDone, moveLeadStage, setTemperature, updateLead } from "@/server/application/leads";
import { bookMeeting, cancelMeeting, completeFollowUp, markMeetingDone, scheduleFollowUp } from "@/server/application/schedule";
import { DEMO_PASSWORD, DEMO_USERS } from "@/server/infrastructure/seed";
import { dashboardSummary, followUpBoard, leadDetail, leadRows, projectRows, settingsView } from "@/server/queries";
import { NOW, kamran, owner, setup } from "./helpers";

const newLead = (over: Record<string, unknown> = {}) =>
  leadInput.parse({ name: "Test Lead", phone: "0300 1112223", projectId: "proj-cc3", ...over });

describe("visibility", () => {
  it("agents see only their own leads; owners see all", async () => {
    const d = setup();
    expect(await leadRows(d, owner)).toHaveLength(24);
    const mine = await leadRows(d, kamran);
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((l) => l.assignedTo === "user-kamran")).toBe(true);
    expect(await leadDetail(d, kamran, "lead-4")).toBeNull(); // Sana Tariq is Usman's
  });
});

describe("leads", () => {
  it("creates a lead with defaults and refuses a duplicate number", async () => {
    const d = setup();
    const r = await createLead(d, kamran, newLead());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.value).toMatchObject({ stage: "new", temperature: "warm", assignedTo: "user-kamran", phone: "923001112223" });
    const dupe = await createLead(d, kamran, newLead({ name: "Again" }));
    expect(dupe.ok).toBe(false);
    if (!dupe.ok) expect(dupe.error.code).toBe("conflict");
    expect(await checkPhone(d, kamran, "0345 555 0163")).toMatchObject({ ok: true, value: { visible: false } });
  });

  it("moves stages, stamps dates, and undo restores everything", async () => {
    const d = setup();
    const before = (await d.db.get("leads", "lead-1"))!;
    const acts = (await d.db.list("activities")).length;
    const r = await moveLeadStage(d, owner, "lead-1", "closed_won");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const after = (await d.db.get("leads", "lead-1"))!;
    expect(after.stage).toBe("closed_won");
    expect(after.stageReachedAt.visit_scheduled).toEqual(NOW);
    expect((await undoChange(d, owner, r.value.undoId)).ok).toBe(true);
    expect(await d.db.get("leads", "lead-1")).toEqual(before);
    expect((await d.db.list("activities")).length).toBe(acts);
    expect((await undoChange(d, owner, r.value.undoId)).ok).toBe(false);
  });

  it("bulk moves only visible leads", async () => {
    const d = setup();
    expect((await bulkMoveStage(d, kamran, ["lead-1", "lead-4"], "closed_won")).ok).toBe(false);
    const r = await bulkMoveStage(d, owner, ["lead-1", "lead-4"], "closed_won");
    expect(r.ok && r.value.value.moved).toBe(1); // lead-4 is already closed_won in the seed
  });

  it("a visit makes the lead hot and locks temperature", async () => {
    const d = setup();
    const r = await markVisitDone(d, owner, "lead-3"); // Hina Raza, visit booked today
    expect(r.ok).toBe(true);
    const detail = (await leadDetail(d, owner, "lead-3"))!;
    expect(detail.lead.temperature).toBe("hot");
    expect(detail.meetings.find((m) => m.type === "visit")?.doneAt).toEqual(NOW);
    expect(await setTemperature(d, owner, "lead-3", "cold")).toMatchObject({ ok: false, error: { code: "conflict" } });
  });

  it("update keeps an agent's ownership and validates budget", async () => {
    const d = setup();
    const bad = leadInput.safeParse({ name: "A", phone: "0300 1112223", projectId: "proj-cc3", budgetMinLakh: "120", budgetMaxLakh: "80" });
    expect(bad.success).toBe(false);
    const r = await updateLead(d, kamran, "lead-1", newLead({ name: "Ayesha K", phone: "0300 555 0142", assignedTo: "user-zainab" }));
    expect(r.ok && r.value.value.assignedTo).toBe("user-kamran");
  });

  it("delete: owners only, takes the lead's follow-ups and meetings with it, undo brings all back", async () => {
    const d = setup();
    const owned = async (id: string) => Promise.all((["followUps", "meetings", "notes", "activities"] as const).map(async (t) => (await d.db.list(t)).filter((r) => r.leadId === id).length));
    const before = await owned("lead-4");
    expect(before[0]).toBeGreaterThan(0);
    expect(await deleteLead(d, kamran, "lead-1")).toMatchObject({ ok: false, error: { code: "forbidden" } });
    const r = await deleteLead(d, owner, "lead-4");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(await d.db.get("leads", "lead-4")).toBeUndefined();
    expect(await owned("lead-4")).toEqual([0, 0, 0, 0]);
    expect((await undoChange(d, owner, r.value.undoId)).ok).toBe(true);
    expect((await d.db.get("leads", "lead-4"))?.name).toBe("Sana Tariq");
    expect(await owned("lead-4")).toEqual(before);
  });
});

describe("projects", () => {
  it("creates a project with units and team; agents can't; available can't exceed total; name is unique", async () => {
    const d = setup();
    expect(await createProject(d, kamran, { name: "New Tower", unitsTotal: 50, unitsAvailable: 10, memberIds: [] })).toMatchObject({ ok: false, error: { code: "forbidden" } });
    const bad = projectInput.safeParse({ name: "X", unitsTotal: 10, unitsAvailable: 20, memberIds: [] });
    expect(bad.success).toBe(false);
    const dupe = await createProject(d, owner, { name: "Chapal Courtyard 3", unitsTotal: 10, unitsAvailable: 5, memberIds: [] });
    expect(dupe).toMatchObject({ ok: false, error: { code: "conflict" } });
    const r = await createProject(d, owner, { name: "New Tower", unitsTotal: 50, unitsAvailable: 10, memberIds: ["user-kamran", "not-a-user"] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.value).toMatchObject({ name: "New Tower", unitsTotal: 50, unitsAvailable: 10, memberIds: ["user-kamran"] });
    const row = (await projectRows(d, owner)).find((p) => p.name === "New Tower")!;
    expect(row).toMatchObject({ unitsAvailable: 10, unitsSold: 40, leadCount: 0 });
    expect(row.members.map((m) => m.name)).toEqual(["Kamran"]);
  });

  it("updates a project's units and team", async () => {
    const d = setup();
    const r = await updateProject(d, owner, "proj-cc3", { name: "Chapal Courtyard 3", unitsTotal: 120, unitsAvailable: 20, memberIds: ["user-usman"] });
    expect(r.ok).toBe(true);
    const row = (await projectRows(d, owner)).find((p) => p.id === "proj-cc3")!;
    expect(row).toMatchObject({ unitsAvailable: 20, unitsSold: 100 });
    expect(row.members.map((m) => m.name)).toEqual(["Usman"]);
  });
});

describe("settings", () => {
  it("updates your profile name and normalizes the phone; email is unchanged", async () => {
    const d = setup();
    const r = await updateProfile(d, kamran, { name: "Kamran Ali", phone: "0300 111 2233" });
    expect(r.ok).toBe(true);
    const u = (await d.db.get("users", "user-kamran"))!;
    expect(u).toMatchObject({ name: "Kamran Ali", phone: "923001112233", email: "kamran@pruvia.test" });
  });

  it("only the owner can edit the agency", async () => {
    const d = setup();
    expect(await updateAgency(d, kamran, { name: "X", phone: "0300 1234567" })).toMatchObject({ ok: false, error: { code: "forbidden" } });
    const r = await updateAgency(d, owner, { name: "Provia Properties Pvt", phone: "0301 2345678" });
    expect(r.ok).toBe(true);
    expect(await d.db.get("agencies", "agency-pruvia")).toMatchObject({ name: "Provia Properties Pvt", phone: "923012345678" });
  });

  it("settingsView lists the team with lead counts and the agency edit flag", async () => {
    const d = setup();
    const ownerView = await settingsView(d, owner);
    expect(ownerView.canEditAgency).toBe(true);
    expect(ownerView.team.length).toBe(5);
    const kamranRow = ownerView.team.find((m) => m.name === "Kamran")!;
    expect(kamranRow.leadCount).toBeGreaterThan(0);
    expect((await settingsView(d, kamran)).canEditAgency).toBe(false);
  });
});

describe("follow-ups and meetings", () => {
  it("buckets follow-ups and lists visited leads with nothing booked", async () => {
    const d = setup();
    const b = await followUpBoard(d, owner);
    expect(b.overdue.map((f) => f.lead.name)).toEqual(["Sana Tariq", "Bilal Ahmed", "Ayesha Khan"]);
    expect(b.visitedNothingBooked.map((l) => l.name)).toEqual(["Yasir Khan"]);
  });

  it("completing with Visit booked creates the follow-up and the calendar visit", async () => {
    const d = setup();
    const ayesha = (await followUpBoard(d, owner)).overdue.find((f) => f.lead.id === "lead-1")!;
    const no = await completeFollowUp(d, owner, ayesha.id, { outcome: "visit_booked" } as never);
    expect(no.ok).toBe(true); // contract refuses this; the use case accepts a missing next for other outcomes
    const d2 = setup();
    const f = (await followUpBoard(d2, owner)).overdue.find((x) => x.lead.id === "lead-1")!;
    const when = new Date(+NOW + 2 * 864e5);
    const r = await completeFollowUp(d2, owner, f.id, { outcome: "visit_booked", note: undefined, next: { type: "call", dueAt: when } });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.value.next?.type).toBe("visit");
    expect((await d2.db.list("meetings")).some((m) => m.leadId === "lead-1" && +m.startsAt === +when && m.followUpId === r.value.value.next?.id)).toBe(true);
  });

  it("schedules a visit as a follow-up plus a meeting; cancel removes both from view; done makes hot", async () => {
    const d = setup();
    const s = await scheduleFollowUp(d, kamran, { leadId: "lead-1", type: "visit", dueAt: new Date(+NOW + 864e5), note: undefined });
    expect(s.ok).toBe(true);
    if (!s.ok) return;
    const meetingId = s.value.value.meetingId!;
    expect((await cancelMeeting(d, kamran, meetingId)).ok).toBe(true);
    expect(await d.db.get("followUps", s.value.value.id)).toBeUndefined();
    const b = await bookMeeting(d, kamran, { leadId: "lead-1", type: "visit", place: "site", startsAt: new Date(+NOW + 864e5), durationMin: 60 });
    expect(b.ok && b.value.value.meeting.place).toBe("site");
    if (!b.ok) return;
    expect((await markMeetingDone(d, kamran, b.value.value.meeting.id)).ok).toBe(true);
    expect((await leadDetail(d, kamran, "lead-1"))!.lead.temperature).toBe("hot");
  });

  it("dashboard figures come from the same data", async () => {
    const d = setup();
    const s = await dashboardSummary(d, owner);
    expect(s.overdue).toBe(3);
    expect(s.stages).toMatchObject({ new: 5, contacted: 5, interested: 5, visit_scheduled: 5, closed_won: 3, closed_lost: 1 });
    expect(s.hot).toBe(8);
  });
});

describe("auth", () => {
  it("signs in seeded users and creates an agency with its owner", async () => {
    const d = setup();
    expect((await signIn(d, DEMO_USERS.owner, DEMO_PASSWORD)).ok).toBe(true);
    expect((await signIn(d, DEMO_USERS.owner, "wrong")).ok).toBe(false);
    const r = await createAgencyWithOwner(d, { agency: "New Agency", phone: "0301 2223334", email: "boss@new.pk", password: "longenough" }, NOW);
    expect(r.ok && r.value.user.role).toBe("owner");
    expect((await createAgencyWithOwner(d, { agency: "X", phone: "0301 2223334", email: "boss@new.pk", password: "longenough" }, NOW)).ok).toBe(false);
  });
});
