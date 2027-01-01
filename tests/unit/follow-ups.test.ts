import { describe, expect, it } from "vitest";
import { dayAfter, nextDue, tapeLifts, tapePos } from "@/features/follow-ups/logic";
import { completeFollowUp } from "@/server/application/schedule";
import { followUpBoard } from "@/server/queries";
import { NOW, kamran, owner, setup } from "./helpers";

describe("follow-ups screen logic", () => {
  it("places times on the 9 am to 9 pm tape in Karachi time", () => {
    expect(tapePos(new Date("2026-12-25T04:00:00Z"))).toBe(0); // 9 am
    expect(tapePos(NOW)).toBeCloseTo((4.5 / 12) * 100); // 1:30 pm
    expect(tapePos(new Date("2026-12-25T16:00:00Z"))).toBe(100); // 9 pm
    expect(tapePos(new Date("2026-12-25T18:00:00Z"))).toBe(100); // clamped
  });

  it("alternates flags closer than 30px between two heights", () => {
    expect(tapeLifts([10, 11, 12, 50], 1000)).toEqual([0, 1, 0, 0]);
    expect(tapeLifts([10, 20], 1000)).toEqual([0, 0]);
  });

  it("works out the next follow-up from the dialog's choice", () => {
    expect(dayAfter(NOW, 2)).toBe("2026-12-27");
    expect(nextDue("2d", NOW, "", "11:00")?.toISOString()).toBe("2026-12-27T06:00:00.000Z");
    expect(nextDue("1d", NOW, "", "09:30")?.toISOString()).toBe("2026-12-26T04:30:00.000Z");
    expect(nextDue("pick", NOW, "2026-12-30", "15:00")?.toISOString()).toBe("2026-12-30T10:00:00.000Z");
    expect(nextDue("pick", NOW, "", "15:00")).toBeNull();
    expect(nextDue("none", NOW, "2026-12-30", "15:00")).toBeNull();
  });
});

describe("follow-up board", () => {
  it("an agent sees only their own follow-ups", async () => {
    const d = setup();
    const b = await followUpBoard(d, kamran);
    const all = [...b.overdue, ...b.today, ...b.upcoming, ...b.done];
    expect(all.length).toBeGreaterThan(0);
    const kamranLeads = new Set((await d.db.list("leads")).filter((l) => l.assignedTo === "user-kamran").map((l) => l.id));
    expect(all.every((f) => kamranLeads.has(f.lead.id))).toBe(true);
    const sana = (await followUpBoard(d, owner)).overdue.find((f) => f.lead.name === "Sana Tariq")!;
    expect((await completeFollowUp(d, kamran, sana.id, { outcome: "no_answer", note: undefined })).ok).toBe(false);
  });
});
