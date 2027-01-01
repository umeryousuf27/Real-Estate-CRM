import type { PasswordHasher } from "../application/ports";
import { dayKey, normalizePhone } from "../domain/rules";
import { karachiDate } from "../domain/time";
import {
  STAGE_LABEL,
  STAGES,
  type Activity,
  type FollowUp,
  type Lead,
  type Meeting,
  type PropertyType,
  type Purpose,
  type SizeUnit,
  type Source,
  type Stage,
  type Temperature,
  type User,
} from "../domain/types";
import type { MemoryStore } from "./memory-store";

/**
 * Sample data for development and review: Provia Properties, its three projects, an owner, four agents
 * and the same 24 leads the design prototypes use. Times are relative to when the server starts.
 * These are test values only; no real people or phone numbers.
 */
export const DEMO_PASSWORD = "pruvia-demo-2026";
export const DEMO_USERS = {
  owner: "owner@pruvia.test",
  kamran: "kamran@pruvia.test",
  zainab: "zainab@pruvia.test",
  usman: "usman@pruvia.test",
  mehwish: "mehwish@pruvia.test",
} as const;

const AGENCY = "agency-pruvia";
const P = { c: "proj-cc3", a: "proj-apv", d: "proj-aaa" } as const;
const SOURCES: Record<string, Source> = { "Meta ad": "meta_ad", WhatsApp: "whatsapp", Referral: "referral", "Walk-in": "walk_in" };
const AGENT_IDS: Record<string, string> = { Kamran: "user-kamran", Zainab: "user-zainab", Usman: "user-usman", Mehwish: "user-mehwish" };
const TYPES: PropertyType[] = ["plot", "house", "apartment", "commercial"];
const SIZES: [number, SizeUnit][] = [[120, "sq_yd"], [5, "marla"], [240, "sq_yd"], [10, "marla"], [80, "sq_yd"]];
const BUDGETS: [number, number][] = [[60, 90], [80, 120], [120, 180], [45, 70], [150, 250]];

// id, name, phone, project, stage index (0 new … 3 visit_scheduled, 4 closed_won, 5 closed_lost), temp, visited, source, agent, minutes since last activity
const LEADS: [number, string, string, keyof typeof P, number, Temperature, 0 | 1, string, string, number][] = [
  [1, "Ayesha Khan", "0300 555 0142", "c", 2, "warm", 0, "Meta ad", "Kamran", 12],
  [2, "Bilal Ahmed", "0321 555 0187", "a", 3, "warm", 1, "WhatsApp", "Zainab", 40],
  [3, "Hina Raza", "0333 555 0119", "d", 3, "warm", 0, "Referral", "Kamran", 95],
  [4, "Sana Tariq", "0345 555 0163", "d", 4, "hot", 1, "Meta ad", "Usman", 130],
  [5, "Omar Siddiqui", "0301 555 0128", "c", 1, "cold", 0, "Meta ad", "Mehwish", 220],
  [6, "Farhan Ali", "0312 555 0171", "a", 0, "cold", 0, "WhatsApp", "Zainab", 25],
  [7, "Nadia Sheikh", "0300 555 0195", "c", 4, "hot", 1, "Walk-in", "Usman", 2880],
  [8, "Imran Qureshi", "0322 555 0134", "d", 0, "warm", 0, "Meta ad", "Kamran", 8],
  [9, "Rabia Hassan", "0334 555 0156", "c", 1, "warm", 0, "Referral", "Mehwish", 300],
  [10, "Danish Malik", "0302 555 0177", "a", 2, "hot", 0, "Meta ad", "Usman", 60],
  [11, "Mahnoor Iqbal", "0315 555 0102", "c", 0, "cold", 0, "Meta ad", "Zainab", 15],
  [12, "Asad Butt", "0346 555 0149", "d", 2, "warm", 0, "WhatsApp", "Kamran", 480],
  [13, "Zara Ahmed", "0300 555 0181", "a", 3, "hot", 0, "Meta ad", "Mehwish", 70],
  [14, "Kashif Mirza", "0323 555 0124", "c", 1, "cold", 0, "Walk-in", "Usman", 1500],
  [15, "Sobia Nawaz", "0333 555 0166", "d", 5, "hot", 1, "Referral", "Zainab", 200],
  [16, "Waqar Hussain", "0301 555 0138", "a", 0, "warm", 0, "Meta ad", "Kamran", 5],
  [17, "Fatima Zaidi", "0312 555 0193", "c", 2, "warm", 0, "WhatsApp", "Mehwish", 150],
  [18, "Usama Rehman", "0345 555 0115", "d", 1, "cold", 0, "Meta ad", "Usman", 4320],
  [19, "Amna Siddiqui", "0321 555 0159", "a", 4, "hot", 1, "Referral", "Zainab", 10080],
  [20, "Hamza Sheikh", "0334 555 0172", "c", 3, "warm", 0, "Meta ad", "Kamran", 35],
  [21, "Mariam Javed", "0302 555 0145", "d", 0, "cold", 0, "WhatsApp", "Mehwish", 50],
  [22, "Saad Akhtar", "0315 555 0188", "a", 1, "warm", 0, "Meta ad", "Usman", 600],
  [23, "Iqra Shah", "0346 555 0131", "c", 2, "cold", 0, "Walk-in", "Zainab", 1440],
  [24, "Yasir Khan", "0300 555 0107", "d", 3, "warm", 1, "Meta ad", "Kamran", 90],
];

export function seedDemo(store: MemoryStore, hasher: PasswordHasher, now: Date) {
  const pw = hasher.hash(DEMO_PASSWORD);
  const at = (days: number, hhmm: string) => karachiDate(dayKey(new Date(+now + days * 864e5)), hhmm);
  const ago = (min: number) => new Date(+now - min * 60000);
  const later = (min: number) => new Date(+now + min * 60000);

  store.seed("agencies", { id: AGENCY, name: "Provia Properties", phone: "923005550100", createdAt: at(-30, "09:00") });
  store.seed("projects", { id: P.c, agencyId: AGENCY, name: "Chapal Courtyard 3", unitsTotal: 120, unitsAvailable: 34, memberIds: ["user-kamran", "user-mehwish"] });
  store.seed("projects", { id: P.a, agencyId: AGENCY, name: "Arabian Park View", unitsTotal: 80, unitsAvailable: 12, memberIds: ["user-zainab", "user-usman"] });
  store.seed("projects", { id: P.d, agencyId: AGENCY, name: "Double A Avenue", unitsTotal: 200, unitsAvailable: 150, memberIds: ["user-kamran", "user-usman", "user-zainab"] });

  const users: User[] = [
    { id: "user-owner", agencyId: AGENCY, name: "Provia Owner", email: DEMO_USERS.owner, role: "owner", passwordHash: pw },
    { id: "user-kamran", agencyId: AGENCY, name: "Kamran", email: DEMO_USERS.kamran, role: "agent", passwordHash: pw },
    { id: "user-zainab", agencyId: AGENCY, name: "Zainab", email: DEMO_USERS.zainab, role: "agent", passwordHash: pw },
    { id: "user-usman", agencyId: AGENCY, name: "Usman", email: DEMO_USERS.usman, role: "agent", passwordHash: pw },
    { id: "user-mehwish", agencyId: AGENCY, name: "Mehwish", email: DEMO_USERS.mehwish, role: "agent", passwordHash: pw },
  ];
  users.forEach((u) => store.seed("users", u));

  let n = 0;
  const id = (p: string) => `${p}-${++n}`;
  const act = (leadId: string, kind: Activity["kind"], text: string, when: Date, sub?: string, by = "user-owner") =>
    store.seed("activities", { id: id("act"), agencyId: AGENCY, leadId, kind, text, sub, at: when, byUserId: by });

  for (const [num, name, phone, p, stageIdx, temp, v, source, agent, mins] of LEADS) {
    const leadId = `lead-${num}`;
    const stage = STAGES[stageIdx] as Stage;
    // closed_won / closed_lost (index 4/5) are reached after the four active stages, not stamped as passed-through.
    const terminal = stageIdx >= 4;
    const depth = terminal ? 3 : stageIdx;
    const reached: Partial<Record<Stage, Date>> = {};
    for (let i = 0; i <= depth; i++) reached[STAGES[i]] = at(-(3 * (depth - i) + 1 + (i ? 0 : 2)), `${10 + i}:00`);
    if (terminal) reached[stage] = at(-1, "15:00");
    const [size, unit] = SIZES[num % 5];
    const [min, max] = BUDGETS[num % 5];
    const lead: Lead = {
      id: leadId,
      agencyId: AGENCY,
      name,
      phone: normalizePhone(phone)!,
      projectId: P[p],
      stage,
      temperature: temp,
      visited: !!v,
      source: SOURCES[source],
      assignedTo: AGENT_IDS[agent],
      propertyType: TYPES[num % 4],
      sizeValue: size,
      sizeUnit: unit,
      purpose: (num % 3 ? "living" : "investment") as Purpose,
      budgetMinLakh: min,
      budgetMaxLakh: max,
      stageReachedAt: reached,
      createdAt: reached.new!,
      lastActivityAt: ago(mins),
    };
    store.seed("leads", lead);
    act(leadId, "created", `Lead created from ${source === "Meta ad" ? "Meta ad" : source}`, reached.new!, `Assigned to ${agent}`, AGENT_IDS[agent]);
    STAGES.filter((s) => s !== "new" && reached[s]).forEach((s) => act(leadId, "stage", `Moved to ${STAGE_LABEL[s]}`, reached[s]!, undefined, AGENT_IDS[agent]));
  }

  const fu = (lead: number, type: FollowUp["type"], note: string, dueAt: Date, extra: Partial<FollowUp> = {}) => {
    const f: FollowUp = { id: id("fu"), agencyId: AGENCY, leadId: `lead-${lead}`, type, note, dueAt, createdBy: "user-owner", ...extra };
    store.seed("followUps", f);
    return f;
  };
  const mt = (lead: number, type: Meeting["type"], startsAt: Date, durationMin = 60, extra: Partial<Meeting> = {}) => {
    // Resolve the lead's project from the seed table (the store's get is async now; seeding stays synchronous).
    const project = P[LEADS.find((l) => l[0] === lead)![3] as keyof typeof P];
    const m: Meeting = {
      id: id("mt"),
      agencyId: AGENCY,
      leadId: `lead-${lead}`,
      type,
      place: type === "visit" ? "site" : "office",
      projectId: project,
      startsAt,
      durationMin,
      createdBy: "user-owner",
      ...extra,
    };
    store.seed("meetings", m);
    return m;
  };
  const pair = (lead: number, type: "visit" | "meeting", startsAt: Date, note: string) => {
    const m = mt(lead, type, startsAt);
    const f = fu(lead, type, note, startsAt, { meetingId: m.id });
    store.seed("meetings", { ...m, followUpId: f.id });
  };

  // Overdue and later today
  fu(4, "call", "Call after site visit", ago(120));
  fu(2, "whatsapp", "Send payment plan after visit", ago(60));
  fu(1, "call", "Confirm visit time", ago(25));
  pair(3, "visit", later(130), "Site visit at Double A Avenue");
  fu(13, "call", "Share the floor plan", later(180));
  fu(10, "whatsapp", "Send the booking form", later(270));
  // Upcoming
  pair(20, "visit", at(1, "11:00"), "Site visit at Chapal Courtyard 3");
  fu(15, "call", "Talk through the payment plan", at(1, "14:00"));
  fu(9, "whatsapp", "Send the location pin", at(1, "17:00"));
  fu(12, "call", "Check budget and timeline", at(3, "10:30"));
  pair(17, "visit", at(3, "12:00"), "Site visit at Chapal Courtyard 3");
  pair(22, "meeting", at(4, "15:00"), "Office meeting with the family");
  // Done today
  fu(8, "call", "First call", ago(240), { doneAt: ago(236), outcome: "no_answer" });
  fu(16, "whatsapp", "Send the project brochure", ago(200), { doneAt: ago(195), outcome: "interested_call_back", doneNote: "Wants a 5 marla plot" });
  fu(4, "whatsapp", "Send the corner plot options", at(-2, "12:00"), { doneAt: at(-2, "12:05"), outcome: "interested_call_back" });

  // Past meetings (done) that made those leads hot
  for (const [lead, type, days, hhmm, dur] of [
    [2, "visit", -4, "11:00", 60],
    [4, "visit", -3, "16:00", 60],
    [24, "visit", -2, "14:00", 90],
    [15, "meeting", -1, "12:00", 60],
    [7, "meeting", 0, "11:00", 60],
  ] as const) {
    const startsAt = at(days, hhmm);
    mt(lead, type, startsAt, dur, { doneAt: new Date(+startsAt + dur * 60000) });
    if (type === "visit") act(`lead-${lead}`, "visit_done", `Site visit done, now hot`, new Date(+startsAt + dur * 60000));
  }

  store.seed("notes", {
    id: id("note"),
    agencyId: AGENCY,
    leadId: "lead-4",
    body: "Wants a corner plot. Her husband decides on the payment plan, so include him on the next call.",
    at: at(-3, "17:10"),
    byUserId: "user-usman",
  });
}
