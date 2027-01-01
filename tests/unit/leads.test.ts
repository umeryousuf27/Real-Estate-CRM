import { describe, expect, it } from "vitest";
import { activeFilters, parseFilters, toQuery } from "@/features/leads/filters";
import { leadRows } from "@/server/queries";
import { kamran, owner, setup } from "./helpers";

describe("leads URL filters", () => {
  it("reads filters from the URL and drops only the bad values", () => {
    const f = parseFilters({ stage: "contacted", temperature: "boiling", q: "ayesha", sort: "name", dir: ["desc", "asc"], view: "board" });
    expect(f).toEqual({ stage: "contacted", q: "ayesha", sort: "name", dir: "desc" });
    expect(parseFilters({})).toEqual({ sort: "recent", dir: "asc" });
  });

  it("writes a query string without defaults and round-trips", () => {
    expect(toQuery({ sort: "recent", dir: "asc" })).toBe("");
    const f = parseFilters({ q: " 0300 ", projectId: "proj-cc3", sort: "stage" });
    const q = toQuery(f, "list");
    expect(q).toBe("?q=0300&projectId=proj-cc3&sort=stage&view=list");
    expect(parseFilters(Object.fromEntries(new URLSearchParams(q)))).toEqual(f);
    expect(activeFilters(f)).toBe(2);
  });

  it("the filters the screen sends narrow the rows, and agents stay limited to their own", async () => {
    const d = setup();
    const hotNew = await leadRows(d, owner, parseFilters({ temperature: "hot" }));
    expect(hotNew.length).toBeGreaterThan(0);
    expect(hotNew.every((r) => r.temperature === "hot")).toBe(true);
    expect((await leadRows(d, owner, parseFilters({ q: "0300 555 0142" }))).map((r) => r.name)).toEqual(["Ayesha Khan"]);
    expect(await leadRows(d, owner, parseFilters({ q: "nobody by this name" }))).toEqual([]);
    expect((await leadRows(d, kamran, parseFilters({ stage: "new" }))).every((r) => r.assignedTo === "user-kamran" && r.stage === "new")).toBe(true);
  });
});
