import { expect, test, type Page } from "@playwright/test";
import { fmtLongDay } from "../../src/server/domain/time";
import { signInAs } from "./helpers";

const list = (page: Page) => page.locator("#fu-list");
const row = (page: Page, name: string) => list(page).locator("li[data-flip]", { hasText: name });
const tab = (page: Page, name: string) => page.getByRole("tab", { name: new RegExp(`^${name}`) });
const count = async (page: Page, name: string) => Number(await tab(page, name).locator("b").textContent());
const toast = (page: Page) => page.getByRole("status");

async function openComplete(page: Page, name: string) {
  await page.getByRole("button", { name: `Complete follow-up with ${name}` }).click();
  const dlg = page.getByRole("dialog", { name: "Complete follow-up" });
  await expect(dlg).toBeVisible();
  return dlg;
}

test("overdue follow-ups show in ink with the clock, a filled WhatsApp and the overdue count", async ({ page }) => {
  await signInAs(page, "owner");
  await page.goto("/follow-ups");
  await expect(page.getByRole("heading", { name: "Follow-ups" })).toBeVisible();
  await expect(tab(page, "Overdue")).toHaveAttribute("aria-selected", "true");
  const rows = list(page).locator("li[data-flip]");
  await expect(rows.first()).toBeVisible();
  expect(await count(page, "Overdue")).toBe(await rows.count());
  const ayesha = row(page, "Ayesha Khan");
  await expect(ayesha.locator(".late")).toContainText("overdue");
  await expect(ayesha.locator(".late svg")).toBeVisible();
  await expect(ayesha.getByRole("link", { name: "WhatsApp Ayesha Khan" })).toHaveClass(/primary/);
  // The day tape has a flag button per open follow-up today.
  await expect(page.getByRole("button", { name: /Ayesha Khan, Call, .*overdue/ })).toBeVisible();
});

test("complete with No answer and a next follow-up, then Undo restores it", async ({ page }) => {
  await signInAs(page, "owner");
  await page.goto("/follow-ups");
  const overdue = await count(page, "Overdue");
  const upcoming = await count(page, "Upcoming");
  const dlg = await openComplete(page, "Ayesha Khan");
  await dlg.getByRole("radio", { name: "No answer" }).check();
  await dlg.getByRole("radio", { name: "Tomorrow" }).check();
  await dlg.getByRole("button", { name: "Complete" }).click();
  await expect(dlg).toBeHidden();
  await expect(row(page, "Ayesha Khan")).toHaveCount(0);
  await expect(toast(page)).toContainText("Done. Next: call tomorrow");
  await expect.poll(() => count(page, "Overdue")).toBe(overdue - 1);
  await expect.poll(() => count(page, "Upcoming")).toBe(upcoming + 1);
  await toast(page).getByRole("button", { name: "Undo" }).click();
  await expect(row(page, "Ayesha Khan")).toBeVisible();
  await expect.poll(() => count(page, "Upcoming")).toBe(upcoming);
});

test("Visit booked needs a date and books the next follow-up as a site visit", async ({ page }) => {
  await signInAs(page, "owner");
  await page.goto("/follow-ups");
  const dlg = await openComplete(page, "Ayesha Khan");
  await dlg.getByRole("radio", { name: "Visit booked" }).check();
  await expect(dlg.getByRole("radio", { name: "Pick a date" })).toBeChecked();
  await expect(dlg.getByRole("radio", { name: "None" })).toBeDisabled();
  await expect(dlg.getByLabel("Type")).toHaveValue("visit");
  await dlg.getByLabel("Date", { exact: true }).fill("");
  await dlg.getByRole("button", { name: "Complete" }).click();
  await expect(dlg.getByText("Choose when the visit is")).toBeVisible();
  // A date a few days out, so it never renders as "today"/"tomorrow"; label from the app's own formatter.
  const future = new Date();
  future.setDate(future.getDate() + 3);
  const ymd = `${future.getFullYear()}-${String(future.getMonth() + 1).padStart(2, "0")}-${String(future.getDate()).padStart(2, "0")}`;
  const day = fmtLongDay(new Date(`${ymd}T15:00`));
  await dlg.getByLabel("Date", { exact: true }).fill(ymd);
  await dlg.getByLabel("Time").fill("15:00");
  await dlg.getByRole("button", { name: "Complete" }).click();
  await expect(toast(page)).toContainText(`Done. Next: site visit ${day}, 3:00 pm`);
  await tab(page, "Upcoming").click();
  const visit = row(page, "Ayesha Khan");
  await expect(visit).toContainText("Site visit");
  await expect(visit).toContainText("3:00 pm");
  await expect(list(page).getByText(day)).toBeVisible();
  await toast(page).getByRole("button", { name: "Undo" }).click();
  await expect(row(page, "Ayesha Khan")).toHaveCount(0);
  await tab(page, "Overdue").click();
  await expect(row(page, "Ayesha Khan")).toBeVisible();
});

test("the Complete dialog blocks submit without an outcome", async ({ page }) => {
  await signInAs(page, "owner");
  await page.goto("/follow-ups");
  const dlg = await openComplete(page, "Ayesha Khan");
  await dlg.getByRole("button", { name: "Complete" }).click();
  await expect(dlg.getByText("Choose an outcome")).toBeVisible();
  await expect(dlg).toBeVisible();
  await dlg.getByRole("button", { name: "Cancel" }).click();
  await expect(dlg).toBeHidden();
  await expect(row(page, "Ayesha Khan")).toBeVisible();
});

test("schedule a follow-up from the visited panel, then Undo", async ({ page }) => {
  await signInAs(page, "owner");
  await page.goto("/follow-ups");
  const nudge = page.getByRole("region", { name: "Visited, no follow-up booked" });
  await nudge.locator("li", { hasText: "Yasir Khan" }).getByRole("button", { name: "Book follow-up" }).click();
  const dlg = page.getByRole("dialog", { name: "Schedule follow-up" });
  await expect(dlg.getByLabel("Lead")).toHaveValue("lead-24");
  await dlg.getByLabel("Note").fill("Discuss the payment plan");
  await dlg.getByRole("button", { name: "Schedule" }).click();
  await expect(toast(page)).toContainText("Yasir Khan: call booked for");
  await expect(tab(page, "Upcoming")).toHaveAttribute("aria-selected", "true");
  await expect(row(page, "Yasir Khan")).toContainText("Discuss the payment plan");
  await expect(nudge).toHaveCount(0);
  await toast(page).getByRole("button", { name: "Undo" }).click();
  await expect(row(page, "Yasir Khan")).toHaveCount(0);
  await expect(nudge).toBeVisible();
});

test("an agent sees only their own follow-ups", async ({ page }) => {
  const token = await signInAs(page, "kamran");
  await page.goto("/follow-ups");
  await expect(row(page, "Ayesha Khan")).toBeVisible();
  await expect(row(page, "Sana Tariq")).toHaveCount(0);
  await expect(row(page, "Bilal Ahmed")).toHaveCount(0);

  const auth = { authorization: `Bearer ${token}` };
  const res = await page.request.get("/api/v1/follow-ups", { headers: auth });
  expect(res.ok()).toBeTruthy();
  const { data } = await res.json();
  const kamrans = ["Ayesha Khan", "Hina Raza", "Imran Qureshi", "Asad Butt", "Waqar Hussain", "Hamza Sheikh", "Yasir Khan"];
  const names = [...data.overdue, ...data.today, ...data.upcoming, ...data.done].map((f: { lead: { name: string } }) => f.lead.name);
  expect(names.length).toBeGreaterThan(0);
  expect(names.every((n: string) => kamrans.includes(n))).toBe(true);

  // Someone else's follow-up is reported as not found, never changed.
  const ownerToken = await signInAs(page, "owner");
  const all = await (await page.request.get("/api/v1/follow-ups?bucket=overdue", { headers: { authorization: `Bearer ${ownerToken}` } })).json();
  const sana = all.data.find((f: { lead: { name: string } }) => f.lead.name === "Sana Tariq");
  const denied = await page.request.post(`/api/v1/follow-ups/${sana.id}/done`, { headers: auth });
  expect(denied.status()).toBe(404);
  const bad = await page.request.post(`/api/v1/follow-ups/${sana.id}/complete`, { headers: auth, data: {} });
  expect(bad.status()).toBe(422);
});

test("a tab with nothing in it shows its empty sentence", async ({ page }) => {
  // Mehwish has nothing overdue in the seed.
  await signInAs(page, "mehwish");
  await page.goto("/follow-ups");
  await expect(tab(page, "Overdue")).toHaveAttribute("aria-selected", "false");
  await tab(page, "Overdue").click();
  await expect(list(page).getByText("Nothing overdue")).toBeVisible();
  await expect(tab(page, "Overdue").locator("b")).toHaveText("0");
});
