import { expect, test, type Page } from "@playwright/test";
import { isPhone, signInAs } from "./helpers";

const undo = (page: Page) => page.getByRole("status").getByRole("button", { name: "Undo" });
const stage = (page: Page, name: string) => page.getByRole("group", { name: "Pipeline stage" }).getByRole("button", { name: new RegExp(`^${name}`) });
const tempGroup = (page: Page) => page.getByRole("group", { name: "Temperature" }).filter({ visible: true });

/** The Actions panel on wide screens; the Actions sheet from the bottom bar on narrow ones. */
async function actions(page: Page) {
  if (isPhone(page)) await page.getByRole("button", { name: "Actions", exact: true }).click();
  return isPhone(page) ? page.locator("dialog[open]") : page.getByRole("complementary", { name: "Contact and actions" });
}

test.beforeEach(async ({ page }) => {
  await signInAs(page, "owner");
});

test("shows the lead, its next follow-up, requirements and contact", async ({ page }) => {
  await page.goto("/leads/lead-4");
  await expect(page.getByRole("heading", { level: 1, name: "Sana Tariq" })).toBeVisible();
  await expect(page.getByText(/overdue: Call after site visit/)).toBeVisible();
  await expect(page.getByText("1.5 crore – 2.5 crore")).toBeVisible();
  await expect(page.getByRole("link", { name: "WhatsApp Sana Tariq" }).filter({ visible: true })).toHaveAttribute("href", /wa\.me\/923455550163/);
  await expect(stage(page, "Negotiation")).toHaveAttribute("aria-pressed", "true");
  // Visited: temperature is locked on Hot.
  await (await actions(page)).waitFor();
  await expect(tempGroup(page).getByRole("button", { name: /Warm/ })).toBeDisabled();
});

test("moving the stage, then Undo", async ({ page }) => {
  await page.goto("/leads/lead-1");
  await expect(stage(page, "Interested")).toHaveAttribute("aria-pressed", "true");
  await stage(page, "Negotiation").click();
  await expect(page.getByRole("status").getByText("Ayesha Khan moved to Negotiation")).toBeVisible();
  await expect(stage(page, "Negotiation")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("tab", { name: /Activity/ }).click();
  await expect(page.getByRole("tabpanel").getByText("Moved to Negotiation")).toBeVisible();
  await undo(page).click();
  await expect(stage(page, "Interested")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("tabpanel").getByText("Moved to Negotiation")).toHaveCount(0);
});

test("adding a note, then Undo", async ({ page }) => {
  await page.goto("/leads/lead-1");
  await page.getByRole("tab", { name: /Notes/ }).click();
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.getByLabel("Add a note")).toBeFocused(); // empty: nothing saved
  const text = `Prefers a corner plot ${Date.now()}`;
  await page.getByLabel("Add a note").fill(text);
  await expect(page.getByText(`${text.length} / 500`)).toBeVisible();
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.getByRole("tabpanel").getByText(text)).toBeVisible();
  await expect(page.getByLabel("Add a note")).toHaveValue("");
  await undo(page).click();
  await expect(page.getByRole("tabpanel").getByText(text)).toHaveCount(0);
});

test("mark visit done makes the lead hot and locks temperature; Undo restores it", async ({ page }) => {
  await page.goto("/leads/lead-1");
  const title = page.locator("section", { has: page.getByRole("heading", { level: 1 }) });
  await expect(title.getByText("Warm", { exact: true })).toBeVisible();
  await (await actions(page)).getByRole("button", { name: "Mark visit done" }).click();
  await expect(page.getByRole("status").getByText("Ayesha Khan: visit done, now hot")).toBeVisible();
  await expect(title.getByText("Hot", { exact: true })).toBeVisible();
  await expect(stage(page, "Visit scheduled")).toHaveAttribute("aria-pressed", "true");
  const sheet = await actions(page);
  await expect(sheet.getByRole("button", { name: "Mark visit done" })).toHaveCount(0);
  await expect(tempGroup(page).getByRole("button", { name: /Hot/ })).toHaveAttribute("aria-pressed", "true");
  for (const t of ["Hot", "Warm", "Cold"]) await expect(tempGroup(page).getByRole("button", { name: new RegExp(t) })).toBeDisabled();
  await expect(page.getByText("Hot since the site visit").filter({ visible: true })).toBeVisible();
  if (isPhone(page)) await page.getByRole("button", { name: "Close", exact: true }).filter({ visible: true }).click();
  await undo(page).click();
  await expect(title.getByText("Warm", { exact: true })).toBeVisible();
  await expect(stage(page, "Interested")).toHaveAttribute("aria-pressed", "true");
});

test("changing temperature, then Undo", async ({ page }) => {
  await page.goto("/leads/lead-1");
  await (await actions(page)).waitFor();
  await tempGroup(page).getByRole("button", { name: /Cold/ }).click();
  await expect(page.getByRole("status").getByText("Ayesha Khan is now Cold")).toBeVisible();
  if (isPhone(page)) await page.getByRole("button", { name: "Close", exact: true }).filter({ visible: true }).click();
  await undo(page).click();
  const title = page.locator("section", { has: page.getByRole("heading", { level: 1 }) });
  await expect(title.getByText("Warm", { exact: true })).toBeVisible();
});

test("scheduling a site visit books it on the calendar; Undo removes it", async ({ page }) => {
  await page.goto("/leads/lead-1");
  await (await actions(page)).getByRole("button", { name: "Schedule follow-up" }).click();
  const dlg = page.getByRole("dialog", { name: "Schedule follow-up" });
  await dlg.getByLabel("Type").selectOption("visit");
  await dlg.getByLabel("Note").fill("Show the corner plots");
  await dlg.getByRole("button", { name: "Schedule" }).click();
  await expect(page.getByRole("status").getByText(/^Site visit booked for/)).toBeVisible();
  await expect(page.getByRole("tab", { name: /Follow-ups/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel").getByText("Show the corner plots")).toBeVisible();
  await page.getByRole("tab", { name: /Meetings/ }).click();
  await expect(page.getByRole("tabpanel").getByText("Site visit")).toBeVisible();
  await undo(page).click();
  await expect(page.getByRole("tabpanel").getByText("No meetings yet. Book a site visit when the lead is ready.")).toBeVisible();
});

test("an agent opening another agent's lead gets not found", async ({ page }) => {
  await signInAs(page, "kamran");
  const res = await page.goto("/leads/lead-4");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Lead not found" })).toBeVisible();
  await expect(page.getByText("Sana Tariq")).toHaveCount(0);
  const api = await page.request.get("/api/v1/leads/lead-4");
  expect(api.status()).toBe(404);
});

test("REST: detail, notes, activity, temperature refused after a visit", async ({ page }) => {
  const r = page.request;
  const d = await (await r.get("/api/v1/leads/lead-4")).json();
  expect(d.data.lead.name).toBe("Sana Tariq");
  expect((await (await r.get("/api/v1/leads/lead-4/notes")).json()).data.length).toBeGreaterThan(0);
  expect((await (await r.get("/api/v1/leads/lead-4/activity")).json()).data.length).toBeGreaterThan(0);
  expect((await r.post("/api/v1/leads/lead-4/temperature", { data: { temperature: "cold" } })).status()).toBe(409);
  expect((await r.post("/api/v1/leads/lead-4/notes", { data: { body: "" } })).status()).toBe(422);
  const dupe = await (await r.get("/api/v1/leads/check-phone?phone=03455550163")).json();
  expect(dupe.data).toMatchObject({ id: "lead-4", visible: true });
});
