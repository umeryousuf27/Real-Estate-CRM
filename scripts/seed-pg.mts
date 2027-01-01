// One-off: seed the Supabase/Postgres object-store with the same demo data the in-memory store uses.
// Run: npm run seed:pg   (reads PG* env vars; see package.json). Truncates app_* first, so it is idempotent.
import postgres from "postgres";
import { MemoryStore } from "../src/server/infrastructure/memory-store.ts";
import { seedDemo } from "../src/server/infrastructure/seed.ts";
import { scryptHasher } from "../src/server/infrastructure/security.ts";
import type { TableName } from "../src/server/application/ports.ts";

const sql = postgres({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT ?? 5432),
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  database: process.env.PGDATABASE ?? "postgres",
  ssl: "require",
  prepare: false,
});

const TABLES: TableName[] = ["agencies", "users", "projects", "leads", "followUps", "meetings", "activities", "notes"];

const mem = new MemoryStore();
seedDemo(mem, scryptHasher, new Date());

let count = 0;
await sql.begin(async (t) => {
  await t`truncate app_rows, app_undo, app_tokens`;
  for (const table of TABLES) {
    for (const row of (await mem.list(table)) as { id: string; agencyId?: string }[]) {
      const agencyId = table === "agencies" ? row.id : row.agencyId ?? null;
      await t`insert into app_rows (table_name, id, agency_id, data) values (${table}, ${row.id}, ${agencyId}, ${t.json(row)})`;
      count++;
    }
  }
});

console.log(`Seeded ${count} rows into app_rows.`);
await sql.end();
