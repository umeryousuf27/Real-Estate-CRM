"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { signInInput } from "@/contracts";
import type { ActionResult } from "@/server/actions";
import { parseInput } from "@/server/actions";
import { signIn } from "@/server/application/auth";
import { deps } from "@/server/infrastructure/container";
import { SESSION_COOKIE, SESSION_MAX_AGE, signSession } from "@/server/infrastructure/security";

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
  const res = signIn(deps(), parsed.data.email, parsed.data.password);
  if (!res.ok) return { ok: false, error: res.error };
  await startSession(res.value.id);
  redirect("/dashboard");
}

export async function signOutAction() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
