import { expect, test, type Page } from "@playwright/test";
import { dayKey } from "../../src/server/domain/rules";
import { addDays, mondayOf, rangeText, weekRange } from "../../src/features/meetings/week";
import { isPhone, signInAs } from "./helpers";

const thisWeek = () => mondayOf(dayKey(new Date()));
// Weeks far enough ahead that the seed has nothing in them.
const emptyWeek = (n: number) => addDays(thisWeek(), 7 * n);

const dialog = (page: Page, name: string) => page.getByRole("dialog", { name });
const toast = (page: Page) => page.getByRole("status").filter({ hasText: /\S/ });

/** Books a site visit for Ayesha Khan at 11:00 on the Wednesday of `week`: from a slot on desktop, from Book on phones. */
async function bookVisit(page: Page, week: string) {
  const wed = addDays(week, 2);
  await page.goto(`/meetings?week=${week}`);
  if (isPhone(page)) {
    await page.getByRole("button", { name: /^Book/ }).click();
    await page.getByLabel("Date").fill(wed);
    await page.getByLabel("Start").fill("11:00");
  } else {
    await page.locator(`[data-col="${wed}"]`).click({ position: { x: 20, y: 2 * 64 + 10 } });
  }
  const dlg = dialog(page, "Book meeting");
  await expect(dlg).toBeVisible();
  await expect(dlg.getByLabel("Date")).toHaveValue(wed);
  await expect(dlg.getByLabel("Start")).toHaveValue("11:00");
  await dlg.getByLabel("Lead").selectOption({ label: "Ayesha Khan · Chapal Courtyard 3" });
  await expect(dlg.getByText("Free at this time")).toBeVisible();
  await dlg.getByRole("button", { name: "Book", exact: true }).click();
  await expect(dlg).toBeHidden();
  await expect(toast(page)).toContainText("Site visit with Ayesha Khan booked");
  return wed;
}

/** The booked visit in whichever view is showing; opens its details. */
async function openVisit(page: Page) {
  if (isPhone(page)) await page.getByRole("region", { name: "Day agenda" }).getByRole("listitem").filter({ hasText: "Ayesha Khan" }).getByRole("button", { name: "Details" }).click();
  else await page.getByRole("button", { name: /^Site visit with Ayesha Khan/ }).click();
  await expect(dialog(page, "Site visit with Ayesha Khan")).toBeVisible();
}
const visitShown = (page: Page) =>
  isPhone(page) ? page.getByRole("region", { name: "Day agenda" }).getByText("Ayesha Khan") : page.getByRole("button", { name: /^Site visit with Ayesha Khan/ });

async function cancelVisit(page: Page) {
  await openVisit(page);
  await dialog(page, "Site visit with Ayesha Khan").getByRole("button", { name: "Cancel meeting" }).click();
  await expect(toast(page)).toContainText("Meeting with Ayesha Khan cancelled");
  await expect(visitShown(page)).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  await signInAs(page, "owner");
});

test("this week shows the seeded site visits and meetings", async ({ page }) => {
  await page.goto("/meetings");
  await expect(page.getByRole("heading", { name: "Meetings" })).toBeVisible();
  await expect(page.getByText(rangeText(thisWeek()))).toBeVisible();
  if (isPhone(page)) {
    // Phones open on today's agenda.
    const agenda = page.getByRole("region", { name: "Day agenda" });
    await expect(agenda.getByText("Hina Raza")).toBeVisible();
    await expect(agenda.getByText("Nadia Sheikh")).toBeVisible();
    await expect(agenda.getByText(/^Now/)).toBeVisible();
  } else {
    const week = page.getByRole("region", { name: "Week calendar" });
    await expect(week.getByRole("button", { name: /^Site visit with Hina Raza, Warm/ })).toBeVisible();
    await expect(week.getByRole("button", { name: /^Office meeting with Nadia Sheikh, Hot.*, done$/ })).toBeVisible();
    // A day head opens that day's agenda.
    await week.getByRole("button", { name: /today$/ }).click();
    await expect(page.getByRole("region", { name: "Day agenda" }).getByText("Hina Raza")).toBeVisible();
    await page.getByRole("button", { name: "Week", exact: true }).click();
    await expect(week).toBeVisible();
  }
});

test("book from a slot, warn on overlap, cancel and Undo", async ({ page }) => {
  const week = emptyWeek(5);
  const wed = await bookVisit(page, week);
  await expect(visitShown(page)).toBeVisible();

  // Booking over it warns before anything is saved.
  await page.getByRole("button", { name: /^Book/ }).click();
  const dlg = dialog(page, "Book meeting");
  await dlg.getByLabel("Date").fill(wed);
  await dlg.getByLabel("Start").fill("11:30");
  await expect(dlg.getByText("Overlaps Ayesha Khan, 11:00 am to 12:00 pm")).toBeVisible();
  await dlg.getByRole("button", { name: "Cancel" }).click();
  await expect(dlg).toBeHidden();

  await cancelVisit(page);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(visitShown(page)).toBeVisible();

  // Restore: leave no booking behind.
  await cancelVisit(page);
});

test("marking a visit done shows it done and the lead hot; Undo restores it", async ({ page }) => {
  await bookVisit(page, emptyWeek(6));
  await openVisit(page);
  await dialog(page, "Site visit with Ayesha Khan").getByRole("button", { name: "Mark visit done" }).click();
  await expect(toast(page)).toContainText("Ayesha Khan: visit done, now hot");
  if (isPhone(page)) {
    const row = page.getByRole("region", { name: "Day agenda" }).getByRole("listitem").filter({ hasText: "Ayesha Khan" });
    await expect(row).toContainText("Site visit · done");
    await expect(row).toContainText("Hot");
  } else {
    await expect(page.getByRole("button", { name: /^Site visit with Ayesha Khan, Hot.*, done$/ })).toBeVisible();
  }
  await page.getByRole("button", { name: "Undo" }).click();
  if (isPhone(page)) await expect(page.getByRole("region", { name: "Day agenda" }).getByRole("listitem").filter({ hasText: "Ayesha Khan" })).toContainText("Warm");
  else await expect(page.getByRole("button", { name: /^Site visit with Ayesha Khan, Warm/ })).toBeVisible();
  await cancelVisit(page);
});

test("week navigation is kept in the URL", async ({ page }) => {
  await page.goto("/meetings");
  const next = addDays(thisWeek(), 7);
  await page.getByRole("button", { name: "Next week" }).click();
  await expect(page).toHaveURL(new RegExp(`week=${next}`));
  await expect(page.getByText(rangeText(next))).toBeVisible();
  await page.getByRole("button", { name: "Previous week" }).click();
  await expect(page.getByText(rangeText(thisWeek()))).toBeVisible();
  await page.getByRole("button", { name: "Previous week" }).click();
  await expect(page.getByText(rangeText(addDays(thisWeek(), -7)))).toBeVisible();
  await page.getByRole("button", { name: "Today" }).click();
  await expect(page).toHaveURL(new RegExp(`week=${thisWeek()}`));
  await expect(page.getByText(rangeText(thisWeek()))).toBeVisible();
});

test("a week with nothing booked shows the empty state", async ({ page }) => {
  await page.goto(`/meetings?week=${emptyWeek(10)}`);
  if (isPhone(page)) await expect(page.getByText("No meetings this day. Book one with the button above.")).toBeVisible();
  else await expect(page.getByText("No meetings this week. Book one with the button above.")).toBeVisible();
});

test("REST: agents see only their own meetings; booking returns overlaps; errors map to statuses", async ({ page }) => {
  const ownerToken = await signInAs(page, "owner");
  const kamran = await signInAs(page, "kamran");
  const { from, to } = weekRange(thisWeek());
  const q = `/api/v1/meetings?from=${from.toISOString()}&to=${to.toISOString()}`;
  const as = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

  const all = (await (await page.request.get(q, as(ownerToken))).json()).data as { id: string; lead: { name: string } }[];
  const mine = (await (await page.request.get(q, as(kamran))).json()).data as { lead: { name: string } }[];
  expect(mine.map((m) => m.lead.name)).toContain("Hina Raza");
  expect(mine.map((m) => m.lead.name)).not.toContain("Nadia Sheikh");
  // Another agent's meeting is "not found" to Kamran.
  const nadia = all.find((m) => m.lead.name === "Nadia Sheikh")!;
  expect((await page.request.post(`/api/v1/meetings/${nadia.id}/cancel`, as(kamran))).status()).toBe(404);

  const bad = await page.request.post("/api/v1/meetings", { ...as(kamran), data: { type: "visit" } });
  expect(bad.status()).toBe(422);
  expect((await bad.json()).error.fields.leadId).toBeTruthy();

  const startsAt = new Date(+weekRange(emptyWeek(7)).from + 2 * 864e5 + 11 * 3600e3).toISOString();
  const body = { leadId: "lead-1", type: "visit", startsAt, durationMin: 60 };
  const first = (await (await page.request.post("/api/v1/meetings", { ...as(kamran), data: body })).json()).data;
  expect(first.overlaps).toEqual([]);
  const second = (await (await page.request.post("/api/v1/meetings", { ...as(kamran), data: { ...body, type: "meeting", place: "office" } })).json()).data;
  expect(second.overlaps.map((m: { id: string }) => m.id)).toEqual([first.meeting.id]);

  const done = await page.request.post(`/api/v1/meetings/${second.meeting.id}/done`, as(kamran));
  expect(done.ok()).toBeTruthy();
  const { undoId } = await done.json();
  expect((await page.request.post(`/api/v1/meetings/${second.meeting.id}/done`, as(kamran))).status()).toBe(409);
  expect((await page.request.post(`/api/v1/undo/${undoId}`, as(kamran))).ok()).toBeTruthy();
  for (const m of [first.meeting, second.meeting]) expect((await page.request.post(`/api/v1/meetings/${m.id}/cancel`, as(kamran))).ok()).toBeTruthy();
});
