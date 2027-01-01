import "server-only";
import postgres from "postgres";
import type { Deps } from "../application/ports";
import { MemoryStore } from "./memory-store";
import { PgStore } from "./pg-store";
import { consoleMailer, scryptHasher } from "./security";
import { seedDemo } from "./seed";

/**
 * Composition root: picks the adapters. With DATABASE_URL set, data is persisted in Supabase/Postgres
 * (PgStore); otherwise it is the seeded in-memory store for local/dev. Seed the Postgres store once with
 * `npm run seed:pg` — the app never seeds it on boot, since the data is durable.
 */
const g = globalThis as unknown as { __pruvia?: Deps };

export function deps(): Deps {
  if (!g.__pruvia) {
    const url = process.env.DATABASE_URL;
    if (url) {
      // Serverless + Supabase transaction pooler: no prepared statements, a small pool, and a short
      // connect timeout so a bad connection errors fast instead of hanging to a 504. Deploy region is
      // pinned to fra1 (vercel.json) to sit next to the eu-central-1 database.
      const sql = postgres(url, { prepare: false, ssl: "require", max: 3, idle_timeout: 20, connect_timeout: 10 });
      g.__pruvia = { db: new PgStore(sql), passwords: scryptHasher, mailer: consoleMailer };
    } else {
      const db = new MemoryStore();
      if (process.env.SEED_DEMO !== "0") seedDemo(db, scryptHasher, new Date());
      g.__pruvia = { db, passwords: scryptHasher, mailer: consoleMailer };
    }
  }
  return g.__pruvia;
}
