import { expect, test, type Page } from "@playwright/test";
import { DEMO_PASSWORD, DEMO_USERS } from "../../src/server/infrastructure/seed";
import { signInAs } from "./helpers";

// Cases from the E2E test plan that the current MVP actually supports, adapted to the real
// routes (no /register, /inventory, /team; sign-up is the "Create agency" tab on /login).
const field = (page: Page, label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });

// TC-AUTH-001: every protected route redirects a signed-out visitor to /login.
for (const path of ["/dashboard", "/leads", "/follow-ups", "/meetings", "/projects", "/settings"]) {
  test(`protected route ${path} redirects to login when signed out`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);
  });
}

// TC-LOGIN-003: a non-existent email gives the same generic error as a wrong password (no enumeration).
test("a non-existent email shows the same generic error (no enumeration)", async ({ page }) => {
  await page.goto("/login");
  await field(page, "Email").fill("nobody@nowhere.com");
  await field(page, "Password").fill("Test@12345");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator(".alert")).toContainText("That email and password don't match");
  await expect(page).toHaveURL(/\/login/);
});

// TC-LOGIN-011: the password visibility toggle.
test("password visibility toggle reveals and hides the password", async ({ page }) => {
  await page.goto("/login");
  const pw = field(page, "Password");
  await pw.fill(DEMO_PASSWORD);
  await expect(pw).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show" }).click();
  await expect(pw).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide" }).click();
  await expect(pw).toHaveAttribute("type", "password");
});

// TC-REG-006: an invalid email on sign-up is rejected inline.
test("create agency rejects an invalid email format", async ({ page }) => {
  await page.goto("/login#create");
  await expect(page.getByRole("heading", { name: "Start your agency" })).toBeVisible();
  await field(page, "Agency name").fill("Bad Email Co");
  await field(page, "Mobile number").fill("0300 1234567");
  await field(page, "Email").fill("not-an-email");
  await field(page, "Password").fill("long-enough");
  await page.getByRole("button", { name: "Create agency", exact: true }).click();
  await expect(page.getByText("Enter an email like name@agency.pk")).toBeVisible();
  await expect(page).toHaveURL(/#create$/);
});

// TC-REG-003 (adapted): sign-up enforces a minimum password length (the MVP rule is 8+ chars, not the complex rule in the plan).
test("create agency rejects a short password", async ({ page }) => {
  await page.goto("/login#create");
  await field(page, "Agency name").fill("Shorty");
  await field(page, "Mobile number").fill("0300 1234567");
  await field(page, "Email").fill(`short-${Date.now()}-${test.info().project.name}@agency.pk`);
  await field(page, "Password").fill("123");
  await page.getByRole("button", { name: "Create agency", exact: true }).click();
  await expect(page.getByText("Use at least 8 characters")).toBeVisible();
  await expect(page).toHaveURL(/#create$/);
});

// TC-LOGIN-006: the session survives a page refresh.
test("session persists across a refresh", async ({ page }) => {
  await signInAs(page);
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: /Today at/ })).toBeVisible({ timeout: 20_000 });
  await page.reload();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { name: /Today at/ })).toBeVisible();
});

// TC-SEC-004: no auth token is ever exposed in the URL.
test("no auth token appears in the URL while navigating", async ({ page }) => {
  await signInAs(page);
  for (const path of ["/dashboard", "/leads", "/projects", "/settings"]) {
    await page.goto(path);
    expect(page.url()).not.toMatch(/token|session|pruvia_session|jwt/i);
  }
});
