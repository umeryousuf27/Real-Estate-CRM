import { expect, test, type Page } from "@playwright/test";
import { signInAs } from "./helpers";

const undo = (page: Page) => page.getByRole("status").getByRole("button", { name: "Undo" });
// A number no seeded lead has, different per run and per project.
const freshMobile = () => `333 ${String(Date.now()).slice(-7)}`;

test("required-field errors show inline and in the count", async ({ page }) => {
  await signInAs(page, "kamran");
  await page.goto("/leads/new");
  await page.getByRole("button", { name: "Save lead" }).click();
  await expect(page.locator(".alert")).toHaveText("3 fields need fixing before you can save.");
  await expect(page.getByText("Enter the lead's name")).toBeVisible();
  await expect(page.getByText("Enter a mobile number", { exact: true })).toBeVisible();
  await expect(page.getByText("Choose the project the lead is asking about")).toBeVisible();
  await expect(page.getByLabel("Name")).toBeFocused();
  await expect(page.getByLabel("Name")).toHaveAttribute("aria-invalid", "true");
  // Fixing a field clears its error as you type; a bad number says how to write it.
  await page.getByLabel("Name").fill("Test");
  await expect(page.getByText("Enter the lead's name")).toHaveCount(0);
  await page.getByLabel("Mobile number").fill("0300 12");
  await page.getByLabel("Mobile number").blur();
  await expect(page.getByText("Enter a mobile number like 300 1234567")).toBeVisible();
  // Agents can't reassign leads.
  await expect(page.getByLabel("Assigned to")).toHaveCount(0);
});

test("a duplicate mobile warns and links to the existing lead", async ({ page }) => {
  await signInAs(page, "owner");
  await page.goto("/leads/new");
  await page.getByLabel("Mobile number").fill("0345 555 0163");
  await page.getByLabel("Mobile number").blur();
  await expect(page.getByLabel("Mobile number")).toHaveValue("345 5550163");
  await expect(page.getByText("This number is already on Sana Tariq’s lead.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open that lead" })).toHaveAttribute("href", "/leads/lead-4");
  // Agents only learn the number is taken.
  await signInAs(page, "kamran");
  await page.goto("/leads/new");
  await page.getByLabel("Mobile number").fill("0345 555 0163");
  await page.getByLabel("Mobile number").blur();
  await expect(page.getByText("This number is already on another agent’s lead.")).toBeVisible();
});

test("adding a lead with only the required fields lands on its page; Undo removes it", async ({ page }) => {
  await signInAs(page, "kamran");
  await page.goto("/leads/new");
  await expect(page.getByText("Nothing changed yet")).toBeAttached(); // the status is hidden on phones
  const name = `Test Lead ${Date.now()}`;
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Mobile number").fill(freshMobile());
  await page.getByLabel("Project").selectOption({ label: "Arabian Park View" });
  await expect(page.getByText("Unsaved changes")).toBeAttached();
  await page.getByRole("button", { name: "Save lead" }).click();
  await expect(page).toHaveURL(/\/leads\/(?!new)[^/]+$/);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  const title = page.locator("section", { has: page.getByRole("heading", { level: 1 }) });
  await expect(title.getByText("Warm", { exact: true })).toBeVisible();
  await expect(title.getByText("Non-qualified")).toBeVisible();
  await expect(title.getByText("Agent Kamran")).toBeVisible();
  await undo(page).click();
  await expect(page).toHaveURL(/\/leads$/);
});

test("the budget reads out in lakh and crore, and optional chips clear on a second tap", async ({ page }) => {
  await signInAs(page, "owner");
  await page.goto("/leads/new");
  await page.getByLabel("Minimum, in lakh").fill("80");
  await page.getByLabel("Maximum, in lakh").fill("120");
  await expect(page.getByText("80 lakh – 1.2 crore")).toBeVisible();
  await page.getByLabel("Maximum, in lakh").fill("50");
  await page.getByLabel("Maximum, in lakh").blur();
  await expect(page.getByText("The maximum is less than the minimum")).toBeVisible();
  const plot = page.getByRole("radio", { name: "Plot" });
  await page.getByText("Plot", { exact: true }).click();
  await expect(plot).toBeChecked();
  await page.getByText("Plot", { exact: true }).click();
  await expect(plot).not.toBeChecked();
  await expect(page.getByLabel("Assigned to")).toBeVisible();
});

test("editing a lead saves and returns to it; Undo restores the old details", async ({ page }) => {
  await signInAs(page, "owner");
  await page.goto("/leads/lead-1/edit");
  await expect(page.getByRole("heading", { level: 1, name: "Edit Ayesha Khan" })).toBeVisible();
  await expect(page.getByLabel("Name")).toHaveValue("Ayesha Khan");
  await expect(page.getByLabel("Mobile number")).toHaveValue("300 555 0142");
  await page.getByLabel("Other requirements").fill("Corner plot, east facing");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL(/\/leads\/lead-1$/);
  await expect(page.getByText("Corner plot, east facing")).toBeVisible();
  await expect(page.getByRole("status").getByText("Changes saved")).toBeVisible();
  await undo(page).click();
  await expect(page.getByText("Corner plot, east facing")).toHaveCount(0);
});

test("leaving with unsaved changes asks first", async ({ page }) => {
  await signInAs(page, "owner");
  await page.goto("/leads/new");
  await page.getByLabel("Name").fill("Half typed");
  let asked = "";
  page.once("dialog", (d) => {
    asked = d.message();
    void d.dismiss();
  });
  await page.getByRole("link", { name: "Cancel" }).click();
  expect(asked).toBe("You have unsaved changes. Leave without saving?");
  await expect(page).toHaveURL(/\/leads\/new$/);
  page.once("dialog", (d) => void d.accept());
  await page.getByRole("link", { name: "Cancel" }).click();
  await expect(page).toHaveURL(/\/leads$/);
});

test("a visited lead's temperature is locked on the form", async ({ page }) => {
  await signInAs(page, "owner");
  await page.goto("/leads/lead-4/edit");
  await expect(page.getByRole("radio", { name: "Hot" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Cold" })).toBeDisabled();
  await expect(page.getByText("Hot since the site visit")).toBeVisible();
});

test("REST: PATCH validates with the same contract", async ({ page }) => {
  await signInAs(page, "owner");
  const res = await page.request.patch("/api/v1/leads/lead-1", { data: { name: "", phone: "", projectId: "" } });
  expect(res.status()).toBe(422);
  expect((await res.json()).error.fields).toMatchObject({ name: "Enter the lead's name", projectId: "Choose the project the lead is asking about" });
});
