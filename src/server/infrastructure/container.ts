import "server-only";
import type { Deps } from "../application/ports";
import { MemoryStore } from "./memory-store";
import { consoleMailer, scryptHasher } from "./security";
import { seedDemo } from "./seed";

/**
 * Composition root: picks the adapters. Today there is one data source, the seeded in-memory store.
 * When Supabase is connected, return a Supabase-backed DataStore here (DATA_SOURCE=supabase).
 */
const g = globalThis as unknown as { __pruvia?: Deps };

export function deps(): Deps {
  if (!g.__pruvia) {
    const db = new MemoryStore();
    if (process.env.SEED_DEMO !== "0") seedDemo(db, scryptHasher, new Date());
    g.__pruvia = { db, passwords: scryptHasher, mailer: consoleMailer };
  }
  return g.__pruvia;
}
