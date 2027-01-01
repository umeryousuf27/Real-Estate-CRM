import { fail, ok, type Result } from "../domain/result";
import { normalizePhone } from "../domain/rules";
import type { Agency, Project, User } from "../domain/types";
import type { Ctx, Deps } from "./ports";

/** Sign in, email links, password reset and agency sign-up. Agents never sign up; owners add them. */

const WRONG = "That email and password don't match. Try again, or email yourself a sign-in link.";

export async function signIn(deps: Deps, email: string, password: string): Promise<Result<User>> {
  const user = await deps.db.findUserByEmail(email);
  if (!user || !deps.passwords.verify(password, user.passwordHash)) return fail("unauthorized", WRONG);
  return ok(user);
}

export async function requestEmailLink(deps: Deps, email: string, origin: string): Promise<Result<null>> {
  const user = await deps.db.findUserByEmail(email);
  // Same answer whether or not the email exists, so the form can't be used to find accounts.
  if (user) {
    const token = await deps.db.issueToken("email_link", user.id, 60 * 60 * 1000);
    deps.mailer.send(user.email, "Your Provia sign-in link", `${origin}/auth/link?token=${token}`);
  }
  return ok(null);
}

export async function consumeEmailLink(deps: Deps, token: string): Promise<Result<User>> {
  const userId = await deps.db.consumeToken("email_link", token);
  const user = userId && (await deps.db.get("users", userId));
  return user ? ok(user) : fail("unauthorized", "That sign-in link has expired or was already used. Ask for a new one.");
}

export async function requestPasswordReset(deps: Deps, email: string, origin: string): Promise<Result<null>> {
  const user = await deps.db.findUserByEmail(email);
  if (user) {
    const token = await deps.db.issueToken("password_reset", user.id, 60 * 60 * 1000);
    deps.mailer.send(user.email, "Reset your Provia password", `${origin}/login/reset?token=${token}`);
  }
  return ok(null);
}

export async function resetPassword(deps: Deps, token: string, password: string, now: Date): Promise<Result<User>> {
  const userId = await deps.db.consumeToken("password_reset", token);
  const user = userId && (await deps.db.get("users", userId));
  if (!user) return fail("unauthorized", "That reset link has expired or was already used. Ask for a new one.");
  const updated = { ...user, passwordHash: deps.passwords.hash(password) };
  await deps.db.transaction(user.agencyId, (tx) => tx.put("users", updated));
  void now;
  return ok(updated);
}

export interface CreateAgency {
  agency: string;
  phone: string;
  email: string;
  password: string;
}

/** Creates the agency and its owner together, with the agency's first project list empty. */
export async function createAgencyWithOwner(deps: Deps, input: CreateAgency, now: Date): Promise<Result<{ agency: Agency; user: User }>> {
  const phone = normalizePhone(input.phone);
  if (!phone) return fail("validation", "Check the mobile number", { phone: "Enter a mobile number like 300 1234567" });
  if (await deps.db.findUserByEmail(input.email))
    return fail("conflict", "That email already has an account", { email: "That email already has an account. Sign in instead." });
  const agency: Agency = { id: deps.db.newId(), name: input.agency, phone, createdAt: now };
  const user: User = {
    id: deps.db.newId(),
    agencyId: agency.id,
    name: input.agency,
    email: input.email.toLowerCase(),
    phone,
    role: "owner",
    passwordHash: deps.passwords.hash(input.password),
  };
  await deps.db.transaction(agency.id, (tx) => {
    tx.put("agencies", agency);
    tx.put("users", user);
  });
  return ok({ agency, user });
}

export async function listProjects(deps: Deps, ctx: Ctx): Promise<Project[]> {
  return (await deps.db.list("projects", ctx.agencyId)).sort((a, b) => a.name.localeCompare(b.name));
}

export async function listTeam(deps: Deps, ctx: Ctx): Promise<Pick<User, "id" | "name" | "role">[]> {
  return (await deps.db.list("users", ctx.agencyId))
    .map(({ id, name, role }) => ({ id, name, role }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function undoChange(deps: Deps, ctx: Ctx, undoId: string): Promise<Result<null>> {
  return (await deps.db.undo(ctx.agencyId, undoId)) ? ok(null) : fail("conflict", "That change can no longer be undone");
}
