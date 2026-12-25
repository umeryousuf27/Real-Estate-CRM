import type { Ctx, Deps } from "@/server/application/ports";
import { MemoryStore } from "@/server/infrastructure/memory-store";
import { scryptHasher } from "@/server/infrastructure/security";
import { seedDemo } from "@/server/infrastructure/seed";

export const NOW = new Date("2026-12-25T08:30:00Z"); // 1:30 pm in Karachi

export function setup(): Deps {
  const db = new MemoryStore();
  seedDemo(db, scryptHasher, NOW);
  return { db, passwords: scryptHasher, mailer: { send: () => {} } };
}

export const owner: Ctx = { agencyId: "agency-pruvia", userId: "user-owner", role: "owner", now: NOW };
export const kamran: Ctx = { agencyId: "agency-pruvia", userId: "user-kamran", role: "agent", now: NOW };
