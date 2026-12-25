import { expect, test } from "@playwright/test";
import { isPhone, signInAs } from "./helpers";

test("signed-out visitors go to sign in", async ({ page }) => {
  await page.goto("/leads");
  await expect(page).toHaveURL(/\/login/);
});

test("navigation reaches every section and marks the current one", async ({ page }) => {
  await signInAs(page);
  await page.goto("/dashboard");
  const nav = page.getByRole("navigation", { name: "Main" }).filter({ visible: true });
  for (const name of ["Leads", "Follow-ups", "Meetings", "Dashboard"]) {
    await nav.getByRole("link", { name: new RegExp(`^${name}`) }).click();
    await expect(nav.getByRole("link", { name: new RegExp(`^${name}`) })).toHaveAttribute("aria-current", "page");
  }
  if (isPhone(page)) {
    await page.getByRole("button", { name: "More" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  } else {
    await expect(page.getByRole("complementary", { name: "Sidebar" })).toBeVisible();
  }
});

test("REST API rejects requests without a token", async ({ request }) => {
  const res = await request.get("/api/v1/projects");
  expect(res.status()).toBe(401);
});
