import { expect, type Page } from "@playwright/test";
import { DEMO_PASSWORD, DEMO_USERS } from "../../src/server/infrastructure/seed";

export type DemoUser = keyof typeof DEMO_USERS;

/**
 * Signs in through the REST API and sets the session cookie, so specs start on the page they test.
 * Note: the dev server's data is shared and changes persist between specs; restore what you change
 * (or use Undo) and avoid asserting exact counts that other specs may move.
 */
export async function signInAs(page: Page, who: DemoUser = "owner") {
  const res = await page.request.post("/api/v1/auth/sign-in", { data: { email: DEMO_USERS[who], password: DEMO_PASSWORD } });
  expect(res.ok()).toBeTruthy();
  const { data } = await res.json();
  const url = new URL(`http://localhost:${process.env.E2E_PORT ?? 3100}`);
  await page.context().addCookies([{ name: "pruvia_session", value: data.token, domain: url.hostname, path: "/", httpOnly: true, sameSite: "Lax" }]);
  return data.token as string;
}

export const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1200) <= 760;
