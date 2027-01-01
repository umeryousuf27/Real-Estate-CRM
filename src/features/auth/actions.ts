"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createAgencyInput, emailOnlyInput, resetPasswordInput, signInInput } from "@/contracts";
import type { ActionResult } from "@/server/actions";
import { parseInput, toAction } from "@/server/actions";
import { createAgencyWithOwner, requestEmailLink, requestPasswordReset, resetPassword, signIn } from "@/server/application/auth";
import { deps } from "@/server/infrastructure/container";
import { SESSION_COOKIE, SESSION_MAX_AGE, signSession } from "@/server/infrastructure/security";
import { linkOrigin } from "./origin";

export async function startSession(userId: string) {
  (await cookies()).set(SESSION_COOKIE, signSession(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

/** Signs in with email and password. On success redirects to the dashboard. */
export async function signInAction(input: { email: string; password: string }): Promise<ActionResult> {
  const parsed = parseInput(signInInput, input);
  if (!parsed.ok) return parsed.result;
  const res = await signIn(deps(), parsed.data.email, parsed.data.password);
  if (!res.ok) return { ok: false, error: res.error };
  await startSession(res.value.id);
  redirect("/dashboard");
}

export async function signOutAction() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

/** Emails a one-time sign-in link. Answers the same whether or not the email has an account. */
export async function requestEmailLinkAction(email: string): Promise<ActionResult> {
  const parsed = parseInput(emailOnlyInput, { email });
  if (!parsed.ok) return parsed.result;
  return toAction(await requestEmailLink(deps(), parsed.data.email, await linkOrigin()));
}

export async function requestPasswordResetAction(email: string): Promise<ActionResult> {
  const parsed = parseInput(emailOnlyInput, { email });
  if (!parsed.ok) return parsed.result;
  return toAction(await requestPasswordReset(deps(), parsed.data.email, await linkOrigin()));
}

/** Creates the agency and its owner, signs the owner in and opens the dashboard. */
export async function createAgencyAction(input: { agency: string; phone: string; email: string; password: string }): Promise<ActionResult> {
  const parsed = parseInput(createAgencyInput, input);
  if (!parsed.ok) return parsed.result;
  const res = await createAgencyWithOwner(deps(), parsed.data, new Date());
  if (!res.ok) return { ok: false, error: res.error };
  await startSession(res.value.user.id);
  redirect("/dashboard");
}

/** Sets a new password from a reset link, then signs in: the link proved the email, like a sign-in link. */
export async function resetPasswordAction(token: string, password: string): Promise<ActionResult> {
  const parsed = parseInput(resetPasswordInput, { token, password });
  if (!parsed.ok) return parsed.result;
  const res = await resetPassword(deps(), parsed.data.token, parsed.data.password, new Date());
  if (!res.ok) return { ok: false, error: res.error };
  await startSession(res.value.id);
  redirect("/dashboard");
}
