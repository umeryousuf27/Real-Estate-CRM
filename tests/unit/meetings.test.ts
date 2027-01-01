import { describe, expect, it } from "vitest";
import { addDays, defaultDay, mondayOf, parseWeek, rangeText, slotAt, weekRange, yAt } from "@/features/meetings/week";
import { bookMeeting } from "@/server/application/schedule";
import { karachiDate } from "@/server/domain/time";
import { meetingsBetween } from "@/server/queries";
import { kamran, NOW, owner, setup } from "./helpers";

describe("meetings week maths", () => {
  it("snaps any day to its Monday, in Karachi time", () => {
    expect(mondayOf("2026-12-25")).toBe("2026-12-21");
    expect(mondayOf("2026-12-21")).toBe("2026-12-21");
    expect(mondayOf("2026-12-27")).toBe("2026-12-21");
    expect(parseWeek("2026-12-30", NOW)).toBe("2026-12-28");
    expect(parseWeek(undefined, NOW)).toBe("2026-12-21");
    expect(parseWeek("nonsense", NOW)).toBe("2026-12-21");
    // 11 pm UTC on Sunday is already Monday in Karachi.
    expect(parseWeek(undefined, new Date("2026-12-27T20:00:00Z"))).toBe("2026-12-28");
  });

  it("crosses months and years", () => {
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
    expect(rangeText("2026-12-21")).toBe("21–27 December 2026");
    expect(rangeText("2026-12-28")).toBe("28 December – 3 January 2027");
    const { from, to } = weekRange("2026-12-21");
    expect(from.toISOString()).toBe("2026-12-20T19:00:00.000Z");
    expect(+to - +from).toBe(7 * 864e5);
  });

  it("places times on the 9-to-9 tape and turns clicks into half-hour slots", () => {
    expect(yAt(karachiDate("2026-12-25", "09:00"))).toBe(0);
    expect(yAt(karachiDate("2026-12-25", "13:30"))).toBe(4.5 * 64);
    expect(slotAt(0)).toBe("09:00");
    expect(slotAt(64 * 2 + 40)).toBe("11:30");
    expect(slotAt(-5)).toBe("09:00");
    expect(slotAt(64 * 30)).toBe("20:00");
  });

  it("lists today when the week holds it, else Monday", () => {
    expect(defaultDay("2026-12-21", "2026-12-25")).toBe("2026-12-25");
    expect(defaultDay("2026-12-28", "2026-12-25")).toBe("2026-12-28");
  });
});

describe("meetings visibility", () => {
  it("an agent sees only their own leads' meetings, and only their own clashes", async () => {
    const d = setup();
    const { from, to } = weekRange("2026-12-21");
    const all = await meetingsBetween(d, owner, from, to);
    const mine = await meetingsBetween(d, kamran, from, to);
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.length).toBeLessThan(all.length);
    const mineLeads = await Promise.all(mine.map((m) => d.db.get("leads", m.lead.id)));
    expect(mineLeads.every((l) => l!.assignedTo === "user-kamran")).toBe(true);

    // Sobia Nawaz's office meeting (Zainab's lead) is Thursday at noon; Kamran books over it.
    const thu = karachiDate("2026-12-24", "12:00");
    const b = await bookMeeting(d, kamran, { leadId: "lead-1", type: "meeting", place: "office", startsAt: thu, durationMin: 60 });
    expect(b.ok && b.value.value.overlaps).toEqual([]);
    const o = await bookMeeting(d, owner, { leadId: "lead-1", type: "meeting", place: "office", startsAt: thu, durationMin: 30 });
    expect(o.ok && o.value.value.overlaps.map((m) => m.leadId).sort()).toEqual(["lead-1", "lead-15"]);
  });
});
