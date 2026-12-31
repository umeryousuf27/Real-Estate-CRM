import { z } from "zod";
import {
  FOLLOW_UP_TYPES,
  MEETING_TYPES,
  OUTCOMES,
  PLACES,
  PROPERTY_TYPES,
  PURPOSES,
  SIZE_UNITS,
  SOURCES,
  STAGES,
  TEMPERATURES,
} from "@/server/domain/types";

/**
 * Input contracts shared by server actions, REST handlers and forms.
 * Messages are the copy shown under fields, so they follow the design's wording.
 */

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

const optionalNumber = (msg: string) =>
  z
    .union([z.number(), z.string()])
    .optional()
    .transform((v, c) => {
      if (v === undefined || v === "") return undefined;
      const n = typeof v === "number" ? v : Number(String(v).trim());
      if (!Number.isFinite(n) || n <= 0) {
        c.addIssue({ code: "custom", message: msg });
        return z.NEVER;
      }
      return n;
    });

export const signInInput = z.object({
  email: z.email("Enter an email like name@agency.pk").trim(),
  password: z.string().min(1, "Enter your password"),
});

export const emailOnlyInput = z.object({ email: z.email("Enter an email like name@agency.pk").trim() });

export const createAgencyInput = z.object({
  agency: z.string().trim().min(1, "Enter your agency's name").max(80),
  phone: z.string().trim().min(1, "Enter a mobile number"),
  email: z.email("Enter an email like name@agency.pk").trim(),
  password: z.string().min(8, "Use at least 8 characters"),
});

export const resetPasswordInput = z.object({
  token: z.string().min(1),
  password: z.string().min(8, "Use at least 8 characters"),
});

export const leadInput = z
  .object({
    name: z.string().trim().min(1, "Enter the lead's name").max(60),
    phone: z.string().trim().min(1, "Enter a mobile number"),
    email: z.union([z.literal(""), z.email("Enter an email like name@mail.com, or leave it empty")]).optional(),
    projectId: z.string().min(1, "Choose the project the lead is asking about"),
    stage: z.enum(STAGES).default("new"),
    source: z.enum(SOURCES).default("meta_ad"),
    assignedTo: z.string().optional(),
    qualified: z.coerce.boolean().default(false),
    temperature: z.enum(TEMPERATURES).default("warm"),
    propertyType: z.enum(PROPERTY_TYPES).optional(),
    sizeValue: optionalNumber("Enter the size as a number, e.g. 120"),
    sizeUnit: z.enum(SIZE_UNITS).default("sq_yd"),
    purpose: z.enum(PURPOSES).optional(),
    budgetMinLakh: optionalNumber("Enter amounts as numbers in lakh, e.g. 80"),
    budgetMaxLakh: optionalNumber("Enter amounts as numbers in lakh, e.g. 80"),
    otherRequirements: optionalText(300),
  })
  .refine((v) => v.budgetMinLakh == null || v.budgetMaxLakh == null || v.budgetMaxLakh >= v.budgetMinLakh, {
    message: "The maximum is less than the minimum",
    path: ["budgetMaxLakh"],
  });
export type LeadInput = z.infer<typeof leadInput>;

export const leadFilters = z.object({
  q: z.string().trim().optional(),
  stage: z.enum(STAGES).optional(),
  projectId: z.string().optional(),
  source: z.enum(SOURCES).optional(),
  qualified: z.enum(["1", "0"]).optional(),
  temperature: z.enum(TEMPERATURES).optional(),
  sort: z.enum(["name", "stage", "recent"]).default("recent"),
  dir: z.enum(["asc", "desc"]).default("asc"),
});
export type LeadFilters = z.infer<typeof leadFilters>;

export const profileInput = z.object({
  name: z.string().trim().min(1, "Enter your name").max(60),
  phone: z
    .string()
    .trim()
    .max(20)
    .optional()
    .transform((v) => (v ? v : undefined)),
});
export type ProfileInput = z.infer<typeof profileInput>;

export const agencyInput = z.object({
  name: z.string().trim().min(1, "Enter your agency's name").max(80),
  phone: z.string().trim().min(1, "Enter a mobile number"),
});
export type AgencyInput = z.infer<typeof agencyInput>;

export const projectInput = z
  .object({
    name: z.string().trim().min(1, "Enter the project's name").max(80),
    unitsTotal: z.coerce.number({ message: "Enter total units as a number" }).int("Enter a whole number").min(0, "Can't be negative").max(100000),
    unitsAvailable: z.coerce.number({ message: "Enter available units as a number" }).int("Enter a whole number").min(0, "Can't be negative").max(100000),
    memberIds: z.array(z.string()).default([]),
  })
  .refine((v) => v.unitsAvailable <= v.unitsTotal, {
    message: "Available can't be more than total",
    path: ["unitsAvailable"],
  });
export type ProjectInput = z.infer<typeof projectInput>;

export const moveStageInput = z.object({ stage: z.enum(STAGES) });
export const bulkMoveInput = z.object({ ids: z.array(z.string()).min(1), stage: z.enum(STAGES) });
export const temperatureInput = z.object({ temperature: z.enum(TEMPERATURES) });
export const noteInput = z.object({ body: z.string().trim().min(1, "Write the note first").max(500) });

export const followUpInput = z.object({
  leadId: z.string().min(1, "Choose a lead"),
  type: z.enum(FOLLOW_UP_TYPES),
  note: optionalText(100),
  dueAt: z.coerce.date({ message: "Choose a date and time" }),
});
export type FollowUpInput = z.infer<typeof followUpInput>;

export const completeFollowUpInput = z
  .object({
    outcome: z.enum(OUTCOMES, { message: "Choose an outcome" }),
    note: optionalText(200),
    next: z.object({ type: z.enum(FOLLOW_UP_TYPES), dueAt: z.coerce.date() }).optional(),
  })
  .refine((v) => v.outcome !== "visit_booked" || v.next, {
    message: "Choose when the visit is",
    path: ["next"],
  });
export type CompleteFollowUpInput = z.infer<typeof completeFollowUpInput>;

export const meetingInput = z.object({
  leadId: z.string().min(1, "Choose a lead"),
  type: z.enum(MEETING_TYPES),
  place: z.enum(PLACES).default("site"),
  projectId: z.string().optional(),
  startsAt: z.coerce.date({ message: "Choose a date and time" }),
  durationMin: z.coerce.number().int().min(15).max(240).default(60),
});
export type MeetingInput = z.infer<typeof meetingInput>;

export const rangeInput = z.object({ from: z.coerce.date(), to: z.coerce.date() });

/** Turns zod issues into the { field: message } shape forms and the API return. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
