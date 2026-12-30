import { fail, ok, type Result } from "../domain/result";
import { normalizePhone } from "../domain/rules";
import type { Agency, Project, User } from "../domain/types";
import type { Ctx, Deps } from "./ports";

/** Sign in, email links, password reset and agency sign-up. Agents never sign up; owners add them. */

const WRONG = "That email and password don't match. Try again, or email yourself a sign-in link.";

export function signIn(deps: Deps, email: string, password: string): Result<User> {
  const user = deps.db.findUserByEmail(email);
  if (!user || !deps.passwords.verify(password, user.passwordHash)) return fail("unauthorized", WRONG);
  return ok(user);
}

export function requestEmailLink(deps: Deps, email: string, origin: string): Result<null> {
  const user = deps.db.findUserByEmail(email);
  // Same answer whether or not the email exists, so the form can't be used to find accounts.
  if (user) {
    const token = deps.db.issueToken("email_link", user.id, 60 * 60 * 1000);
    deps.mailer.send(user.email, "Your Provia sign-in link", `${origin}/auth/link?token=${token}`);
  }
  return ok(null);
}

export function consumeEmailLink(deps: Deps, token: string): Result<User> {
  const userId = deps.db.consumeToken("email_link", token);
  const user = userId && deps.db.get("users", userId);
  return user ? ok(user) : fail("unauthorized", "That sign-in link has expired or was already used. Ask for a new one.");
}

export function requestPasswordReset(deps: Deps, email: string, origin: string): Result<null> {
  const user = deps.db.findUserByEmail(email);
  if (user) {
    const token = deps.db.issueToken("password_reset", user.id, 60 * 60 * 1000);
    deps.mailer.send(user.email, "Reset your Provia password", `${origin}/login/reset?token=${token}`);
  }
  return ok(null);
}

export function resetPassword(deps: Deps, token: string, password: string, now: Date): Result<User> {
  const userId = deps.db.consumeToken("password_reset", token);
  const user = userId && deps.db.get("users", userId);
  if (!user) return fail("unauthorized", "That reset link has expired or was already used. Ask for a new one.");
  const updated = { ...user, passwordHash: deps.passwords.hash(password) };
  deps.db.transaction(user.agencyId, (tx) => tx.put("users", updated));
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
export function createAgencyWithOwner(deps: Deps, input: CreateAgency, now: Date): Result<{ agency: Agency; user: User }> {
  const phone = normalizePhone(input.phone);
  if (!phone) return fail("validation", "Check the mobile number", { phone: "Enter a mobile number like 300 1234567" });
  if (deps.db.findUserByEmail(input.email))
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
  deps.db.transaction(agency.id, (tx) => {
    tx.put("agencies", agency);
    tx.put("users", user);
  });
  return ok({ agency, user });
}

export function listProjects(deps: Deps, ctx: Ctx): Project[] {
  return deps.db.list("projects", ctx.agencyId).sort((a, b) => a.name.localeCompare(b.name));
}

export function listTeam(deps: Deps, ctx: Ctx): Pick<User, "id" | "name" | "role">[] {
  return deps.db
    .list("users", ctx.agencyId)
    .map(({ id, name, role }) => ({ id, name, role }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function undoChange(deps: Deps, ctx: Ctx, undoId: string): Result<null> {
  return deps.db.undo(ctx.agencyId, undoId) ? ok(null) : fail("conflict", "That change can no longer be undone");
}
