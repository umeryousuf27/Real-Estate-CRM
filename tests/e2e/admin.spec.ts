import { expect, test } from "@playwright/test";
import { signInAs } from "./helpers";

test("owner sees the admin overview and can open an agent's detail", async ({ page }) => {
  await signInAs(page, "owner");
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Team" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("Team members")).toBeVisible();
  await expect(page.getByText("Conversion this month")).toBeVisible();

  await page.getByRole("link", { name: "Kamran" }).first().click();
  await expect(page).toHaveURL(/\/admin\/team\//);
  await expect(page.getByRole("heading", { name: "Kamran" })).toBeVisible();
  await page.getByRole("tab", { name: /Activity/ }).click();
  await expect(page.getByRole("tabpanel")).toBeVisible();
  await page.getByRole("tab", { name: /Follow-up/ }).click();
  await expect(page.getByRole("tabpanel")).toContainText("On-time rate");
});

test("an agent is redirected away from /admin", async ({ page }) => {
  await signInAs(page, "kamran");
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
  // and the REST-free page never exposed admin content
  await expect(page.getByRole("heading", { name: "Team", exact: true })).toHaveCount(0);
});

test("an agent cannot open another agent's detail page", async ({ page }) => {
  await signInAs(page, "kamran");
  await page.goto("/admin/team/user-zainab");
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
});
