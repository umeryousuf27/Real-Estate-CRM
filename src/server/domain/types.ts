// Entities and value types. Pure TypeScript: no framework or database code in the domain.

export const STAGES = ["new", "contacted", "interested", "visit_scheduled", "closed_won", "closed_lost"] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE_LABEL: Record<Stage, string> = {
  new: "New",
  contacted: "Contacted",
  interested: "Interested",
  visit_scheduled: "Visit scheduled",
  closed_won: "Closed won",
  closed_lost: "Closed lost",
};
/** The two terminal outcomes. A lead is in one of them, never both; everything else is active pipeline. */
export const CLOSED_STAGES = ["closed_won", "closed_lost"] as const;
export const isClosed = (stage: Stage): boolean => stage === "closed_won" || stage === "closed_lost";

export const TEMPERATURES = ["hot", "warm", "cold"] as const;
export type Temperature = (typeof TEMPERATURES)[number];
export const TEMPERATURE_LABEL: Record<Temperature, string> = { hot: "Hot", warm: "Warm", cold: "Cold" };

export const SOURCES = ["meta_ad", "whatsapp", "referral", "walk_in"] as const;
export type Source = (typeof SOURCES)[number];
export const SOURCE_LABEL: Record<Source, string> = {
  meta_ad: "Meta ad",
  whatsapp: "WhatsApp",
  referral: "Referral",
  walk_in: "Walk-in",
};

export const ROLES = ["owner", "manager", "agent"] as const;
export type Role = (typeof ROLES)[number];

export const PROPERTY_TYPES = ["plot", "house", "apartment", "commercial"] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];
export const PROPERTY_TYPE_LABEL: Record<PropertyType, string> = {
  plot: "Plot",
  house: "House",
  apartment: "Apartment",
  commercial: "Commercial",
};
export const SIZE_UNITS = ["sq_yd", "marla"] as const;
export type SizeUnit = (typeof SIZE_UNITS)[number];
export const SIZE_UNIT_LABEL: Record<SizeUnit, string> = { sq_yd: "sq yd", marla: "marla" };
export const PURPOSES = ["living", "investment"] as const;
export type Purpose = (typeof PURPOSES)[number];
export const PURPOSE_LABEL: Record<Purpose, string> = { living: "Living", investment: "Investment" };

export const FOLLOW_UP_TYPES = ["call", "whatsapp", "visit", "meeting"] as const;
export type FollowUpType = (typeof FOLLOW_UP_TYPES)[number];
export const FOLLOW_UP_TYPE_LABEL: Record<FollowUpType, string> = {
  call: "Call",
  whatsapp: "WhatsApp",
  visit: "Site visit",
  meeting: "Office meeting",
};
export const OUTCOMES = ["interested_call_back", "no_answer", "visit_booked"] as const;
export type Outcome = (typeof OUTCOMES)[number];
export const OUTCOME_LABEL: Record<Outcome, string> = {
  interested_call_back: "Interested / Call back",
  no_answer: "No answer",
  visit_booked: "Visit booked",
};

export const MEETING_TYPES = ["visit", "meeting"] as const;
export type MeetingType = (typeof MEETING_TYPES)[number];
export const MEETING_TYPE_LABEL: Record<MeetingType, string> = { visit: "Site visit", meeting: "Office meeting" };
export const PLACES = ["office", "site"] as const;
export type Place = (typeof PLACES)[number];

export interface Agency {
  id: string;
  name: string;
  phone: string; // 92XXXXXXXXXX
  createdAt: Date;
}

export interface User {
  id: string;
  agencyId: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  passwordHash: string;
}

export interface Project {
  id: string;
  agencyId: string;
  name: string;
  parentId?: string;
  /** Inventory: total units and how many are still available (sold = total − available). */
  unitsTotal?: number;
  unitsAvailable?: number;
  /** Team members working on this project (user ids in the agency). */
  memberIds?: string[];
}

export interface Lead {
  id: string;
  agencyId: string;
  name: string;
  phone: string; // 92XXXXXXXXXX, unique per agency
  email?: string;
  projectId: string;
  stage: Stage;
  temperature: Temperature;
  visited: boolean;
  source: Source;
  assignedTo: string; // user id
  propertyType?: PropertyType;
  sizeValue?: number;
  sizeUnit?: SizeUnit;
  purpose?: Purpose;
  budgetMinLakh?: number;
  budgetMaxLakh?: number;
  otherRequirements?: string;
  stageReachedAt: Partial<Record<Stage, Date>>;
  createdAt: Date;
  lastActivityAt: Date;
}

export interface FollowUp {
  id: string;
  agencyId: string;
  leadId: string;
  type: FollowUpType;
  note: string;
  dueAt: Date;
  doneAt?: Date;
  outcome?: Outcome;
  doneNote?: string;
  /** Site visits and office meetings are also on the calendar: the linked meeting. */
  meetingId?: string;
  createdBy: string;
}

export interface Meeting {
  id: string;
  agencyId: string;
  leadId: string;
  type: MeetingType;
  place: Place;
  projectId: string;
  startsAt: Date;
  durationMin: number;
  doneAt?: Date;
  cancelledAt?: Date;
  /** The follow-up that shows this meeting on the Follow-ups page. */
  followUpId?: string;
  createdBy: string;
}

export type ActivityKind =
  | "created"
  | "stage"
  | "visit_done"
  | "follow_up_done"
  | "follow_up_booked"
  | "meeting_booked"
  | "meeting_done"
  | "meeting_cancelled"
  | "temperature"
  | "note"
  | "updated";

export interface Activity {
  id: string;
  agencyId: string;
  leadId: string;
  kind: ActivityKind;
  text: string;
  sub?: string;
  at: Date;
  byUserId: string;
}

export interface Note {
  id: string;
  agencyId: string;
  leadId: string;
  body: string;
  at: Date;
  byUserId: string;
}
