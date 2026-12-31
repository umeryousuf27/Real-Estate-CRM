import { expect, test, type Page } from "@playwright/test";
import { DEMO_PASSWORD, DEMO_USERS } from "../../src/server/infrastructure/seed";
import { signInAs } from "./helpers";

// Both forms stay mounted (the hidden one keeps its values), so pick the visible field.
const field = (page: Page, label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });

test("signs in with the demo owner through the form, then signs out", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Your agency's pipeline" })).toBeVisible();
  await field(page, "Email").fill(DEMO_USERS.owner);
  await field(page, "Password").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 }); // first dev compile of the dashboard is slow

  // Sign out lives in the top-bar account menu on every viewport.
  await page.getByRole("button", { name: "Account" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});

test("empty fields and a wrong password show the errors", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("Enter your email")).toBeVisible();
  await expect(page.getByText("Enter your password")).toBeVisible();
  await expect(field(page, "Email")).toBeFocused();

  await field(page, "Email").fill(DEMO_USERS.owner);
  await expect(page.getByText("Enter your email")).toBeHidden();
  await field(page, "Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator(".alert")).toContainText("That email and password don't match");
  await expect(page).toHaveURL(/\/login/);
});

test("creating an agency signs the owner in and opens the dashboard", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("tab", { name: "Create agency" }).click();
  await expect(page.getByRole("heading", { name: "Start your agency" })).toBeVisible();
  await expect(page).toHaveURL(/#create$/);

  await page.getByRole("button", { name: "Create agency", exact: true }).click();
  await expect(page.getByText("Enter your agency's name")).toBeVisible();

  // A new, separate agency: it can't touch the seeded agency's data other specs rely on.
  await field(page, "Agency name").fill("E2E Estates");
  await field(page, "Mobile number").fill("0300 1234567");
  await field(page, "Email").fill(`e2e-${Date.now()}-${test.info().project.name}@agency.pk`);
  await field(page, "Password").fill("e2e-password");
  await page.getByRole("button", { name: "Create agency", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 }); // first dev compile of the dashboard is slow
});

test("signing up with an email that has an account shows the error under Email", async ({ page }) => {
  await page.goto("/login#create");
  await expect(page.getByRole("heading", { name: "Start your agency" })).toBeVisible();
  await field(page, "Agency name").fill("Duplicate");
  await field(page, "Mobile number").fill("3001234567");
  await field(page, "Email").fill(DEMO_USERS.owner);
  await field(page, "Password").fill("long-enough");
  await page.getByRole("button", { name: "Create agency", exact: true }).click();
  await expect(page.getByText("That email already has an account. Sign in instead.")).toBeVisible();
  await expect(field(page, "Email")).toBeFocused();
});

test("asking for a sign-in link shows the check-your-email state", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByText("Enter your email")).toBeVisible();

  await field(page, "Email").fill(DEMO_USERS.kamran);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  const status = page.getByRole("status");
  await expect(status.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await expect(status).toContainText(`We sent a sign-in link to ${DEMO_USERS.kamran}`);
  await page.getByRole("button", { name: "Use a different email" }).click();
  await expect(field(page, "Email")).toBeFocused();

  await page.getByRole("button", { name: "Forgot password?" }).click();
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
});

test("a used or bad link goes back to sign in with a readable error", async ({ page }) => {
  await page.goto("/auth/link?token=not-a-token");
  await expect(page).toHaveURL(/\/login\?error=link/);
  await expect(page.locator(".alert")).toContainText("That sign-in link has expired or was already used");

  await page.goto("/login/reset?token=not-a-token");
  await field(page, "New password").fill("new-password-1");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.locator(".alert")).toContainText("That reset link has expired or was already used");
});

test("a signed-in user visiting /login goes to the dashboard", async ({ page }) => {
  await signInAs(page);
  await page.goto("/login");
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 }); // first dev compile of the dashboard is slow
});

test("REST: agencies, email link and password reset", async ({ request }) => {
  const bad = await request.post("/api/v1/agencies", { data: { agency: "", phone: "1", email: "x", password: "short" } });
  expect(bad.status()).toBe(422);
  expect((await bad.json()).error.fields.agency).toBe("Enter your agency's name");

  const taken = await request.post("/api/v1/agencies", { data: { agency: "A", phone: "03001234567", email: DEMO_USERS.owner, password: "long-enough" } });
  expect(taken.status()).toBe(409);

  const link = await request.post("/api/v1/auth/email-link", { data: { email: "nobody@agency.pk" } });
  expect(link.status()).toBe(200);
  expect(await link.json()).toEqual({ data: null });

  expect((await request.post("/api/v1/auth/password-reset", { data: { email: DEMO_USERS.owner } })).status()).toBe(200);
  const confirm = await request.post("/api/v1/auth/password-reset/confirm", { data: { token: "nope", password: "long-enough" } });
  expect(confirm.status()).toBe(401);
});
