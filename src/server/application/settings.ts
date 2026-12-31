import type { AgencyInput, ProfileInput } from "@/contracts";
import { fail, ok, type Result } from "../domain/result";
import { normalizePhone } from "../domain/rules";
import type { Agency, User } from "../domain/types";
import type { Changed } from "./leads";
import type { Ctx, Deps } from "./ports";

export type SafeUser = Omit<User, "passwordHash">;

const PHONE_ERR = { phone: "Enter a mobile number like 300 1234567" };

/** Any signed-in user may edit their own name and mobile number. */
export function updateProfile(deps: Deps, ctx: Ctx, input: ProfileInput): Result<Changed<SafeUser>> {
  const user = deps.db.get("users", ctx.userId);
  if (!user) return fail("not_found", "Your account wasn't found");
  let phone: string | undefined;
  if (input.phone) {
    const n = normalizePhone(input.phone);
    if (!n) return fail("validation", "Check the mobile number", PHONE_ERR);
    phone = n;
  }
  const next: User = { ...user, name: input.name.trim(), phone };
  const { value, undoId } = deps.db.transaction(ctx.agencyId, (tx) => (tx.put("users", next), next));
  const { passwordHash: _h, ...safe } = value;
  void _h;
  return ok({ value: safe, undoId });
}

/** Only the owner may edit the agency's name and mobile number. */
export function updateAgency(deps: Deps, ctx: Ctx, input: AgencyInput): Result<Changed<Agency>> {
  if (ctx.role !== "owner") return fail("forbidden", "Only the owner can edit the agency");
  const agency = deps.db.get("agencies", ctx.agencyId);
  if (!agency) return fail("not_found", "Agency not found");
  const phone = normalizePhone(input.phone);
  if (!phone) return fail("validation", "Check the mobile number", PHONE_ERR);
  const next: Agency = { ...agency, name: input.name.trim(), phone };
  return ok(deps.db.transaction(ctx.agencyId, (tx) => (tx.put("agencies", next), next)));
}
