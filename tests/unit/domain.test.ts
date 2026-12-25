import { describe, expect, it } from "vitest";
import { displayPhone, displayTemperature, followUpBucket, formatBudget, formatLakh, meetingLanes, normalizePhone } from "@/server/domain/rules";
import { fmtTime, karachiClock, karachiDate, overdueText, timeAgo } from "@/server/domain/time";

describe("phone", () => {
  it("normalizes Pakistani mobiles to 92XXXXXXXXXX", () => {
    expect(normalizePhone("0300 555 0142")).toBe("923005550142");
    expect(normalizePhone("+92 300 5550142")).toBe("923005550142");
    expect(normalizePhone("3005550142")).toBe("923005550142");
    expect(normalizePhone("021 1234567")).toBeNull();
    expect(normalizePhone("0300 555")).toBeNull();
  });
  it("displays as 0300 555 0142", () => expect(displayPhone("923005550142")).toBe("0300 555 0142"));
});

describe("money", () => {
  it("formats lakh and crore", () => {
    expect(formatLakh(80)).toBe("80 lakh");
    expect(formatLakh(120)).toBe("1.2 crore");
    expect(formatLakh(37.5)).toBe("37.5 lakh");
    expect(formatBudget(80, 120)).toBe("80 lakh – 1.2 crore");
    expect(formatBudget(undefined, 90)).toBe("Up to 90 lakh");
    expect(formatBudget()).toBeNull();
  });
});

describe("temperature", () => {
  it("is hot after a site visit", () => {
    expect(displayTemperature({ visited: true, temperature: "cold" })).toBe("hot");
    expect(displayTemperature({ visited: false, temperature: "cold" })).toBe("cold");
  });
});

describe("time in Karachi", () => {
  const now = new Date("2026-12-25T08:30:00Z"); // 1:30 pm PKT
  it("formats and buckets", () => {
    expect(fmtTime(now)).toBe("1:30 pm");
    expect(karachiClock(now)).toMatchObject({ hours: 13, minutes: 30, weekday: 5 });
    expect(+karachiDate("2026-12-25", "13:30")).toBe(+now);
    expect(overdueText(new Date(+now - 120 * 60000), now)).toBe("2 h overdue");
    expect(timeAgo(new Date(+now - 25 * 60000), now)).toBe("25 min ago");
    expect(followUpBucket({ dueAt: new Date(+now - 60000) }, now)).toBe("overdue");
    expect(followUpBucket({ dueAt: new Date(+now + 3600000) }, now)).toBe("today");
    expect(followUpBucket({ dueAt: new Date(+now + 864e5) }, now)).toBe("upcoming");
    expect(followUpBucket({ dueAt: now, doneAt: now }, now)).toBe("done");
  });
});

describe("meeting lanes", () => {
  it("splits overlaps into lanes per cluster", () => {
    const t = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 27, h, m));
    const list = [
      { startsAt: t(6), durationMin: 60 },
      { startsAt: t(6, 15), durationMin: 60 },
      { startsAt: t(6, 30), durationMin: 60 },
      { startsAt: t(10), durationMin: 30 },
    ];
    const lanes = meetingLanes(list);
    expect(list.map((m) => lanes.get(m))).toEqual([
      { lane: 0, lanes: 3 },
      { lane: 1, lanes: 3 },
      { lane: 2, lanes: 3 },
      { lane: 0, lanes: 1 },
    ]);
  });
});
