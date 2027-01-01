import { describe, expect, it } from "vitest";
import { undoChange } from "@/server/application/auth";
import { markFollowUpDone } from "@/server/application/schedule";
import { activityTime, dashboardView } from "@/features/dashboard/view";
import { dashboardSummary, leadRows } from "@/server/queries";
import { NOW, kamran, owner, setup } from "./helpers";

const view = async (d = setup(), ctx = owner) => dashboardView(await dashboardSummary(d, ctx), await leadRows(d, ctx, { sort: "recent" }), ctx.now);

describe("dashboard view", () => {
  it("dates the page in Karachi time and lists stage leads that add up to the tape", async () => {
    const v = await view();
    expect(v.date).toBe("Friday, 25 December");
    for (const s of v.stages) expect(v.leadsByStage[s.key]).toHaveLength(s.count);
    expect(v.leadsByStage.visit_scheduled.map((l) => l.name)).toEqual(["Hamza Sheikh", "Bilal Ahmed", "Zara Ahmed", "Yasir Khan", "Hina Raza"]); // most recent first
  });

  it("puts overdue follow-ups first with how late they are, then today's by time", async () => {
    const v = await view();
    expect(v.followUps[0]).toMatchObject({ late: true, when: "2 h overdue", what: "Call after site visit" });
    const firstToday = v.followUps.find((f) => !f.late)!;
    expect(firstToday.when).toMatch(/^\d{1,2}:\d{2} (am|pm)$/);
  });

  it("an agent's dashboard counts only their own leads", async () => {
    const d = setup();
    const all = await view(d, owner);
    const mine = await view(d, kamran);
    const total = (x: typeof all) => x.stages.reduce((n, s) => n + s.count, 0);
    expect(total(all)).toBe(24);
    expect(total(mine)).toBe(7);
    expect(mine.leadsByStage.contacted).toEqual([]);
    expect(mine.followUps.every((f) => ["Ayesha Khan", "Hina Raza"].includes(f.lead.name))).toBe(true);
    expect(mine.overdue).toBeLessThan(all.overdue);
  });

  it("quick done removes the follow-up and logs it; undo brings it back", async () => {
    const d = setup();
    const before = await view(d);
    const f = before.followUps[0];
    const res = await markFollowUpDone(d, owner, f.id);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const after = await view(d);
    expect(after.followUps.map((x) => x.id)).not.toContain(f.id);
    expect(after.overdue).toBe(before.overdue - 1);
    expect(after.activity[0]).toMatchObject({ name: "Sana Tariq", text: "Call done, call after site visit", time: "Just now" });
    expect((await undoChange(d, owner, res.value.undoId)).ok).toBe(true);
    expect((await view(d)).followUps.map((x) => x.id)).toEqual(before.followUps.map((x) => x.id));
  });

  it("formats activity times", () => {
    expect(activityTime(new Date(+NOW - 30_000), NOW)).toBe("Just now");
    expect(activityTime(new Date("2026-12-25T06:20:00Z"), NOW)).toBe("11:20 am");
    expect(activityTime(new Date(+NOW - 864e5), NOW)).toBe("Yesterday");
  });
});
