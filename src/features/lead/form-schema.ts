import { fieldErrors, leadInput } from "@/contracts";
import { normalizePhone } from "@/server/domain/rules";

/**
 * The lead contract plus the mobile-number format, so the form can say what's wrong before a round trip.
 * The server action parses with this same schema; createLead/updateLead re-check the number anyway.
 */
// A field-level check, so it still runs when another field (e.g. size) fails.
export const leadFormInput = leadInput.safeExtend({
  phone: leadInput.shape.phone.refine((p) => !!normalizePhone(p), "Enter a mobile number like 300 1234567"),
});

/** Form fields that show an error, keyed by the contract path. Budget min and max share one message. */
export const FIELD_OF: Record<string, string> = {
  name: "name",
  phone: "phone",
  email: "email",
  projectId: "project",
  assignedTo: "agent",
  sizeValue: "size",
  budgetMinLakh: "budget",
  budgetMaxLakh: "budget",
};

export function formErrors(fields: Record<string, string> = {}): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, msg] of Object.entries(fields)) {
    const f = FIELD_OF[k];
    if (f && !out[f]) out[f] = msg;
  }
  return out;
}

/** "300 1234567" from anything normalizePhone accepts; otherwise the input as typed. */
export function localMobile(input: string): string {
  const intl = normalizePhone(input);
  return intl ? `${intl.slice(2, 5)} ${intl.slice(5)}` : input;
}

/** The form keeps every field as typed (strings); toInput turns them into the contract's input. */
export type Values = {
  name: string;
  phone: string;
  email: string;
  projectId: string;
  stage: string;
  source: string;
  assignedTo: string;
  qualified: "1" | "0";
  temperature: string;
  propertyType: string;
  sizeValue: string;
  sizeUnit: string;
  purpose: string;
  budgetMinLakh: string;
  budgetMaxLakh: string;
  otherRequirements: string;
};

/** The form's strings as the contract's input. Agents never send an assignee: they can't reassign. */
export function toInput(v: Values, canAssign: boolean) {
  return {
    ...v,
    assignedTo: canAssign ? v.assignedTo : undefined,
    qualified: v.qualified === "1",
    propertyType: v.propertyType || undefined,
    purpose: v.purpose || undefined,
  };
}

export function validate(v: Values, canAssign: boolean): Record<string, string> {
  const r = leadFormInput.safeParse(toInput(v, canAssign));
  return r.success ? {} : formErrors(fieldErrors(r.error));
}
