import { expect, test, type Page } from "@playwright/test";
import { signInAs } from "./helpers";

const stage = (page: Page, name: string) => page.getByRole("button", { name: new RegExp(`^${name}: \\d+ leads$`) });
const leadsPanel = (page: Page) => page.getByRole("region", { name: /^(New|Contacted|Interested|Visit scheduled|Closed won|Closed lost)$/ });

async function stageTotal(page: Page) {
  const labels = await page.locator("[data-stop]").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label") ?? ""));
  expect(labels).toHaveLength(6);
  return labels.reduce((n, l) => n + Number(/(\d+) leads$/.exec(l)?.[1] ?? 0), 0);
}

test("figures render and link to their screens", async ({ page }) => {
  await signInAs(page);
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { level: 1, name: /^Today at / })).toBeVisible();
  const figures = page.getByRole("region", { name: "Today in numbers" });
  await expect(figures.getByRole("link", { name: /^\d+\s*Overdue follow-ups$/ })).toBeVisible();
  await expect(figures.getByRole("link", { name: /^\d+\s*Hot leads$/ })).toBeVisible();
  await expect(figures.getByRole("link", { name: /^\d+\s*Visits today$/ })).toBeVisible();
  await figures.getByRole("link", { name: /Overdue follow-ups/ }).click();
  await expect(page).toHaveURL(/\/follow-ups$/);
});

test("selecting a stage on the tape lists that stage's leads", async ({ page }) => {
  await signInAs(page);
  await page.goto("/dashboard");
  await expect(stage(page, "Visit scheduled")).toHaveAttribute("aria-pressed", "true");
  await expect(leadsPanel(page)).toHaveAccessibleName("Visit scheduled");
  await expect(leadsPanel(page).getByRole("link", { name: "Hina Raza", exact: true })).toBeVisible();

  await stage(page, "New").click();
  await expect(stage(page, "New")).toHaveAttribute("aria-pressed", "true");
  await expect(leadsPanel(page)).toHaveAccessibleName("New");
  await expect(leadsPanel(page).getByRole("link", { name: "Farhan Ali", exact: true })).toBeVisible();
  await expect(leadsPanel(page).getByRole("link", { name: "Hina Raza", exact: true })).toHaveCount(0);

  // Arrow keys move along the tape and select as they go.
  await page.keyboard.press("ArrowRight");
  await expect(stage(page, "Contacted")).toHaveAttribute("aria-pressed", "true");
  await expect(stage(page, "Contacted")).toBeFocused();
  await expect(leadsPanel(page).getByRole("link", { name: "Omar Siddiqui", exact: true })).toBeVisible();
});

test("quick done removes a follow-up and Undo restores it", async ({ page }) => {
  await signInAs(page);
  await page.goto("/dashboard");
  const fu = page.getByRole("region", { name: "Follow-ups" });
  const first = fu.getByRole("button", { name: /^Mark follow-up with .+ done$/ }).first();
  const label = (await first.getAttribute("aria-label"))!;
  const name = /with (.+) done$/.exec(label)![1];
  const overdue = page.getByRole("region", { name: "Today in numbers" }).getByRole("link", { name: /Overdue follow-ups/ });
  const before = (await overdue.textContent())!;

  await first.click();
  await expect(fu.getByRole("button", { name: label })).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText(`Follow-up with ${name} marked done`);
  await expect(page.getByRole("region", { name: "Recent activity" }).getByRole("listitem").first()).toContainText(name);
  await expect(page.getByRole("region", { name: "Recent activity" }).getByRole("listitem").first()).toContainText("Just now");

  await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await expect(fu.getByRole("button", { name: label })).toBeVisible();
  await expect(overdue).toHaveText(before);
});

test("an agent sees only their own leads, and an empty stage says so", async ({ page, browser, baseURL }) => {
  await signInAs(page);
  await page.goto("/dashboard");
  const ownerTotal = await stageTotal(page);

  const agent = await browser.newPage({ baseURL, viewport: page.viewportSize()!, isMobile: (page.viewportSize()?.width ?? 1200) <= 760 });
  try {
    const token = await signInAs(agent, "kamran");
    await agent.goto("/dashboard");
    const agentTotal = await stageTotal(agent);
    expect(agentTotal).toBeGreaterThan(0);
    expect(agentTotal).toBeLessThan(ownerTotal);

    // Kamran has no leads at Contacted.
    await stage(agent, "Contacted").click();
    await expect(leadsPanel(agent)).toContainText("0 leads");
    await expect(leadsPanel(agent)).toContainText("No leads in this stage. Add one or pick another stage.");

    // The REST summary applies the same rule.
    const asAgent = await agent.request.get("/api/v1/dashboard/summary", { headers: { Authorization: `Bearer ${token}` } });
    const asOwner = await page.request.get("/api/v1/dashboard/summary");
    const sum = (s: Record<string, number>) => Object.values(s).reduce((a, b) => a + b, 0);
    expect(sum((await asAgent.json()).data.stages)).toBe(agentTotal);
    expect(sum((await asOwner.json()).data.stages)).toBe(ownerTotal);
  } finally {
    await agent.close();
  }
});

test("REST summary needs a session", async ({ request }) => {
  expect((await request.get("/api/v1/dashboard/summary")).status()).toBe(401);
});
