import { expect, test, type Page } from "@playwright/test";
import { isPhone, signInAs } from "./helpers";

const list = (page: Page) => page.getByRole("region", { name: "Lead list" });
const column = (page: Page, stage: string) => page.getByRole("list", { name: stage, exact: true });
const toast = (page: Page) => page.getByRole("status").filter({ hasText: /moved to|added to|visit done|deleted/ });

/** On phones the stage, project and temperature filters sit behind the Filters button. */
async function openFilters(page: Page) {
  if (isPhone(page)) await page.getByRole("button", { name: /^Filters/ }).click();
}

async function undo(page: Page) {
  await toast(page).getByRole("button", { name: "Undo" }).click();
  await expect(toast(page)).toBeHidden();
}

test("the list filters by stage and temperature through the URL", async ({ page }) => {
  await signInAs(page);
  await page.goto("/leads?view=list");
  await expect(list(page).getByRole("link", { name: "Ayesha Khan", exact: true })).toBeVisible();
  await expect(page.getByText(/^\d+ leads$/)).toBeVisible();

  await openFilters(page);
  await page.getByRole("search").getByLabel("Stage").selectOption("new");
  await expect(page).toHaveURL(/stage=new/);
  await expect(page.getByText(/^Showing \d+ of \d+ leads$/)).toBeVisible();
  await expect(list(page).getByRole("link", { name: "Waqar Hussain", exact: true })).toBeVisible();
  await expect(list(page).getByText("Visit scheduled")).toHaveCount(0);

  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).not.toHaveURL(/stage=/);
  await page.getByRole("group", { name: "Temperature" }).getByRole("button", { name: "Hot" }).click();
  await expect(page).toHaveURL(/temperature=hot/);
  await expect(list(page).getByText("Warm", { exact: true })).toHaveCount(0);
  await expect(list(page).getByText("Cold", { exact: true })).toHaveCount(0);
  await expect(list(page).getByRole("link", { name: "Sana Tariq", exact: true })).toBeVisible();

  // Filters survive a reload because they live in the URL.
  await page.reload();
  await expect(list(page).getByText("Warm", { exact: true })).toHaveCount(0);
  await openFilters(page);
  await expect(page.getByRole("group", { name: "Temperature" }).getByRole("button", { name: "Hot" })).toHaveAttribute("aria-pressed", "true");
});

test("a search that matches nothing shows the empty state", async ({ page }) => {
  await signInAs(page);
  await page.goto("/leads?view=list");
  await page.getByRole("searchbox", { name: "Search" }).fill("nobody by this name");
  await expect(page).toHaveURL(/q=nobody/);
  await expect(list(page).getByText("No leads match these filters")).toBeVisible();
  await list(page).getByRole("button", { name: "Clear filters" }).click();
  await expect(list(page).getByRole("link", { name: "Ayesha Khan", exact: true })).toBeVisible();
  await expect(page.getByRole("searchbox", { name: "Search" })).toHaveValue("");
});

test("phones open on the board, desktops on the list, and the switch keeps the view in the URL", async ({ page }) => {
  await signInAs(page);
  await page.goto("/leads");
  if (isPhone(page)) {
    await expect(page.getByRole("region", { name: "Lead board" })).toBeVisible();
    return;
  }
  await expect(list(page)).toBeVisible();
  await page.getByRole("group", { name: "View" }).getByRole("button", { name: "Board" }).click();
  await expect(page.getByRole("region", { name: "Lead board" })).toBeVisible();
  await expect(page).toHaveURL(/view=board/);
  await expect(column(page, "Visit scheduled").getByRole("listitem", { name: /^Hamza Sheikh/ })).toBeVisible();
});

test("moving a card on the board shows Undo, which puts it back", async ({ page }) => {
  await signInAs(page);
  await page.goto("/leads?view=board");
  await expect(column(page, "Interested").getByRole("listitem", { name: /^Ayesha Khan/ })).toBeVisible();

  await page.getByLabel("Move Ayesha Khan to stage").selectOption("contacted");
  await expect(toast(page)).toContainText("Ayesha Khan moved to Contacted");
  await expect(column(page, "Contacted").getByRole("listitem", { name: /^Ayesha Khan/ })).toBeVisible();
  await expect(column(page, "Interested").getByRole("listitem", { name: /^Ayesha Khan/ })).toHaveCount(0);
  await undo(page);
  await expect(column(page, "Interested").getByRole("listitem", { name: /^Ayesha Khan/ })).toBeVisible();

  if (isPhone(page)) return; // touch screens use the Move menu; dragging is for a mouse
  await column(page, "Interested").getByRole("listitem", { name: /^Ayesha Khan/ }).dragTo(column(page, "Negotiation"));
  await expect(toast(page)).toContainText("Ayesha Khan moved to Negotiation");
  await expect(column(page, "Negotiation").getByRole("listitem", { name: /^Ayesha Khan/ })).toBeVisible();
  await undo(page);
  await expect(column(page, "Interested").getByRole("listitem", { name: /^Ayesha Khan/ })).toBeVisible();
});

test("bulk move two leads, then Undo restores both", async ({ page }) => {
  await signInAs(page);
  await page.goto("/leads?view=list");
  const row = (name: string) => list(page).getByRole("row").filter({ has: page.getByRole("link", { name, exact: true }) });
  await expect(row("Waqar Hussain")).toContainText("New");
  await expect(row("Imran Qureshi")).toContainText("New");

  await page.getByRole("checkbox", { name: "Select Waqar Hussain" }).check();
  await page.getByRole("checkbox", { name: "Select Imran Qureshi" }).check();
  const bulk = page.getByRole("region", { name: "Bulk actions" });
  await expect(bulk).toContainText("2 selected");
  await bulk.getByLabel("Move selected leads to stage").selectOption("negotiation");
  await bulk.getByRole("button", { name: "Move" }).click();

  await expect(toast(page)).toContainText("2 leads moved to Negotiation");
  await expect(row("Waqar Hussain")).toContainText("Negotiation");
  await expect(row("Imran Qureshi")).toContainText("Negotiation");
  await expect(bulk).toBeHidden();
  await undo(page);
  await expect(row("Waqar Hussain")).toContainText("New");
  await expect(row("Imran Qureshi")).toContainText("New");
});

test("quick add creates a lead in New, and Undo removes it", async ({ page }) => {
  await signInAs(page);
  await page.goto("/leads?view=list");
  const name = `E2E Lead ${Date.now() % 100000}`;
  await page.getByRole("button", { name: "Add lead" }).click();
  const dlg = page.getByRole("dialog", { name: "Add lead" });
  await dlg.getByLabel("Name").fill(name);
  await dlg.getByLabel("Phone").fill("0300 12");
  await dlg.getByRole("button", { name: "Save lead" }).click();
  await expect(dlg.getByText("Enter a mobile number like 300 1234567")).toBeVisible();

  await dlg.getByLabel("Phone").fill(`0399 ${String(Date.now()).slice(-7)}`);
  await dlg.getByRole("button", { name: "Save lead" }).click();
  await expect(dlg).toBeHidden();
  await expect(toast(page)).toContainText(`${name} added to New`);
  await expect(list(page).getByRole("link", { name, exact: true })).toBeVisible();
  await undo(page);
  await expect(list(page).getByRole("link", { name, exact: true })).toHaveCount(0);
});

test("the ⋯ menu opens details and edit, and deletes a lead with Undo", async ({ page }) => {
  await signInAs(page);
  await page.goto("/leads?view=list");
  const link = (name: string) => list(page).getByRole("link", { name, exact: true });
  const menu = page.locator("[popover]:popover-open"); // one open at a time

  await page.getByRole("button", { name: "Actions for Mariam Javed" }).click();
  await expect(menu.getByRole("link", { name: "Edit" })).toHaveAttribute("href", "/leads/lead-21/edit");
  await menu.getByRole("link", { name: "Details" }).click();
  await expect(page).toHaveURL(/\/leads\/lead-21$/);
  await expect(page.getByRole("heading", { name: "Mariam Javed" })).toBeVisible();

  await page.goto("/leads?view=list");
  await page.getByRole("button", { name: "Actions for Iqra Shah" }).click();
  await menu.getByRole("button", { name: "Delete" }).click();
  await expect(toast(page)).toContainText("Iqra Shah deleted");
  await expect(link("Iqra Shah")).toHaveCount(0);
  await undo(page);
  await expect(link("Iqra Shah")).toBeVisible();

  // The board's cards carry the same menu.
  await page.goto("/leads?view=board");
  await page.getByRole("button", { name: "Actions for Iqra Shah" }).click();
  await expect(menu.getByRole("button", { name: "Delete" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("[popover]:popover-open")).toHaveCount(0);
});

test("agents get no Delete, and the API refuses them", async ({ page }) => {
  const token = await signInAs(page, "kamran");
  await page.goto("/leads?view=list");
  await page.getByRole("button", { name: "Actions for Ayesha Khan" }).click();
  const open = page.locator("[popover]:popover-open");
  await expect(open.getByRole("link", { name: "Edit" })).toBeVisible();
  await expect(open.getByRole("button", { name: "Delete" })).toHaveCount(0);

  const auth = { Authorization: `Bearer ${token}` };
  expect((await page.request.delete("/api/v1/leads/lead-1", { headers: auth })).status()).toBe(403);
  expect((await page.request.delete("/api/v1/leads/lead-4", { headers: auth })).status()).toBe(404); // not theirs: looks missing
});

test("an agent sees only their own leads", async ({ page }) => {
  const token = await signInAs(page, "kamran");
  await page.goto("/leads?view=list");
  await expect(list(page).getByRole("link", { name: "Ayesha Khan", exact: true })).toBeVisible();
  await expect(list(page).getByRole("link", { name: "Sana Tariq", exact: true })).toHaveCount(0);
  await expect(list(page).getByRole("link", { name: "Bilal Ahmed", exact: true })).toHaveCount(0);
  if (!isPhone(page)) await expect(list(page).getByRole("columnheader", { name: "Agent" })).toHaveCount(0);

  const res = await page.request.get("/api/v1/leads", { headers: { Authorization: `Bearer ${token}` } });
  const { data } = await res.json();
  expect(data.length).toBeGreaterThan(0);
  expect(data.every((l: { assignedTo: string }) => l.assignedTo === "user-kamran")).toBe(true);
  // Another agent's lead is reported as missing, never as forbidden.
  const other = await page.request.post("/api/v1/leads/lead-4/stage", { headers: { Authorization: `Bearer ${token}` }, data: { stage: "closed" } });
  expect(other.status()).toBe(404);
});

test("REST: move a stage, bulk move, validation and undo", async ({ page }) => {
  const token = await signInAs(page);
  const auth = { Authorization: `Bearer ${token}` };
  const moved = await page.request.post("/api/v1/leads/lead-9/stage", { headers: auth, data: { stage: "interested" } });
  expect(moved.ok()).toBe(true);
  const one = await moved.json();
  expect(one.data.stage).toBe("interested");
  expect((await page.request.post(`/api/v1/undo/${one.undoId}`, { headers: auth })).ok()).toBe(true);

  const bulk = await page.request.post("/api/v1/leads/bulk/stage", { headers: auth, data: { ids: ["lead-9", "lead-5"], stage: "negotiation" } });
  const many = await bulk.json();
  expect(many.data.moved).toBe(2);
  expect((await page.request.post(`/api/v1/undo/${many.undoId}`, { headers: auth })).ok()).toBe(true);

  const bad = await page.request.post("/api/v1/leads/bulk/stage", { headers: auth, data: { ids: [], stage: "nowhere" } });
  expect(bad.status()).toBe(422);
  const filtered = await page.request.get("/api/v1/leads?stage=contacted&sort=name", { headers: auth });
  const rows = (await filtered.json()).data as { name: string; stage: string }[];
  expect(rows.every((r) => r.stage === "contacted")).toBe(true);
  expect(rows.map((r) => r.name)).toEqual([...rows.map((r) => r.name)].sort((a, b) => a.localeCompare(b)));
});
