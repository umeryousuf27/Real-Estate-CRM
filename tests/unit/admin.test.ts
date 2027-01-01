import { describe, expect, it } from "vitest";
import { adminOverview, agentDetail } from "@/server/queries/admin";
import { owner, setup } from "./helpers";

describe("admin overview", () => {
  it("summarises the whole team", async () => {
    const d = setup();
    const o = await adminOverview(d, owner);
    expect(o.summary.members).toBe(5);
    expect(o.agents).toHaveLength(5);
    // every seeded lead is assigned to one of the agents
    expect(o.agents.reduce((s, a) => s + a.assigned, 0)).toBe(24);
    // pipeline (not-closed) total reconciles with per-agent active counts
    expect(o.summary.pipelineLeads).toBe(o.agents.reduce((s, a) => s + a.active, 0));
    const kamran = o.agents.find((a) => a.id === "user-kamran")!;
    expect(kamran.assigned).toBeGreaterThan(0);
    expect(kamran.active).toBeLessThanOrEqual(kamran.assigned);
    expect(kamran.closedWon).toBeLessThanOrEqual(kamran.assigned);
    expect(typeof o.summary.conversionRate).toBe("number");
  });
});

describe("agent detail", () => {
  it("builds a detail for a real user, null for an unknown one", async () => {
    const d = setup();
    expect(await agentDetail(d, owner, "not-a-user")).toBeNull();
    const det = (await agentDetail(d, owner, "user-kamran"))!;
    expect(det.user.name).toBe("Kamran");
    expect(det.stats.leadsTotal).toBeGreaterThan(0);
    // grouped pipeline holds exactly this agent's leads
    expect(det.pipeline.every((g) => g.leads.length > 0)).toBe(true);
    expect(det.pipeline.reduce((s, g) => s + g.leads.length, 0)).toBe(det.stats.leadsTotal);
    expect(det.followups.weekly).toHaveLength(6);
    expect(det.stats.closedAll).toBeGreaterThanOrEqual(det.stats.closedMonth);
  });
});
