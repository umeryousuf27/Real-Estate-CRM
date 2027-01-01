import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { cache } from "react";
import type postgres from "postgres";
import type { DataStore, TableName, Tables, Tx } from "../application/ports";
import type { User } from "../domain/types";

const UNDO_TTL_MS = 2 * 60 * 1000;
// jsonb keeps Date as an ISO string; turn those back into Date on read so the domain sees real Dates.
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
function revive(value: unknown): unknown {
  if (typeof value === "string") return ISO.test(value) ? new Date(value) : value;
  if (Array.isArray(value)) return value.map(revive);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = revive(v);
    return out;
  }
  return value;
}

// agencies is the one table whose rows carry no agencyId; a lead/project/etc. carries its own.
function agencyOf(table: TableName, row: { id: string; agencyId?: string }): string | null {
  return table === "agencies" ? row.id : row.agencyId ?? null;
}

type Write = { op: "put"; table: TableName; row: { id: string; agencyId?: string } } | { op: "remove"; table: TableName; id: string };

/**
 * Supabase/Postgres adapter for the DataStore port. Stores each domain object as a JSONB row in app_rows
 * (see supabase/migrations/0005_app_store.sql). Same semantics as MemoryStore, but durable and transactional.
 */
export class PgStore implements DataStore {
  constructor(private sql: postgres.Sql) {}

  newId() {
    return randomUUID();
  }

  // Per-request read memoization: read models re-read the same tables many times in one request
  // (the dashboard alone lists "leads" ~5×). React cache() dedupes identical reads within a request.
  // Writes go through transaction()/undo, which are uncached and always hit the database.
  private cachedGet = cache(async (table: TableName, id: string): Promise<unknown> => {
    const rows = await this.sql<{ data: unknown }[]>`select data from app_rows where table_name = ${table} and id = ${id}`;
    return rows.length ? revive(rows[0].data) : undefined;
  });
  private cachedList = cache(async (table: TableName, agencyId?: string): Promise<unknown[]> => {
    const rows =
      agencyId === undefined || table === "agencies"
        ? await this.sql<{ data: unknown }[]>`select data from app_rows where table_name = ${table}`
        : await this.sql<{ data: unknown }[]>`select data from app_rows where table_name = ${table} and agency_id = ${agencyId}`;
    return rows.map((r) => revive(r.data));
  });

  async get<K extends TableName>(table: K, id: string): Promise<Tables[K] | undefined> {
    return (await this.cachedGet(table, id)) as Tables[K] | undefined;
  }

  async list<K extends TableName>(table: K, agencyId?: string): Promise<Tables[K][]> {
    return (await this.cachedList(table, agencyId)) as Tables[K][];
  }

  async findUserByEmail(email: string): Promise<User | undefined> {
    const e = email.trim().toLowerCase();
    const rows = await this.sql<{ data: unknown }[]>`select data from app_rows where table_name = 'users' and data->>'email' = ${e} limit 1`;
    return rows.length ? (revive(rows[0].data) as User) : undefined;
  }

  async transaction<T>(agencyId: string, fn: (tx: Tx) => T): Promise<{ value: T; undoId: string }> {
    const writes: Write[] = [];
    const tx: Tx = {
      put: (table, row) => void writes.push({ op: "put", table, row }),
      remove: (table, id) => void writes.push({ op: "remove", table, id }),
    };
    // fn is synchronous and only buffers writes; if it throws, nothing has touched the database.
    const value = fn(tx);
    const undoId = randomBytes(16).toString("hex");
    await this.sql.begin(async (t) => {
      const seen = new Set<string>();
      const before: { table: TableName; id: string; row: unknown }[] = [];
      for (const w of writes) {
        const id = w.op === "put" ? w.row.id : w.id;
        const key = `${w.table}:${id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const cur = await t<{ data: unknown }[]>`select data from app_rows where table_name = ${w.table} and id = ${id}`;
        before.push({ table: w.table, id, row: cur.length ? cur[0].data : null });
      }
      for (const w of writes) {
        if (w.op === "put") {
          await t`insert into app_rows (table_name, id, agency_id, data) values (${w.table}, ${w.row.id}, ${agencyOf(w.table, w.row)}, ${t.json(w.row)})
                  on conflict (table_name, id) do update set agency_id = excluded.agency_id, data = excluded.data`;
        } else {
          await t`delete from app_rows where table_name = ${w.table} and id = ${w.id}`;
        }
      }
      await t`insert into app_undo (undo_id, agency_id, expires, before) values (${undoId}, ${agencyId}, ${Date.now() + UNDO_TTL_MS}, ${t.json(before)})`;
      await t`delete from app_undo where expires < ${Date.now()}`;
    });
    return { value, undoId };
  }

  async undo(agencyId: string, undoId: string): Promise<boolean> {
    const rows = await this.sql<{ agency_id: string; expires: string; before: { table: TableName; id: string; row: unknown }[] }[]>`
      select agency_id, expires, before from app_undo where undo_id = ${undoId}`;
    const rec = rows[0];
    if (!rec || rec.agency_id !== agencyId || Number(rec.expires) < Date.now()) return false;
    await this.sql.begin(async (t) => {
      for (const b of [...rec.before].reverse()) {
        if (b.row === null) {
          await t`delete from app_rows where table_name = ${b.table} and id = ${b.id}`;
        } else {
          const row = b.row as { id: string; agencyId?: string };
          await t`insert into app_rows (table_name, id, agency_id, data) values (${b.table}, ${b.id}, ${agencyOf(b.table, row)}, ${t.json(b.row as postgres.JSONValue)})
                  on conflict (table_name, id) do update set agency_id = excluded.agency_id, data = excluded.data`;
        }
      }
      await t`delete from app_undo where undo_id = ${undoId}`;
    });
    return true;
  }

  async issueToken(kind: "email_link" | "password_reset", userId: string, ttlMs: number): Promise<string> {
    const token = randomBytes(24).toString("base64url");
    await this.sql`insert into app_tokens (token, kind, user_id, expires) values (${token}, ${kind}, ${userId}, ${Date.now() + ttlMs})`;
    return token;
  }

  async consumeToken(kind: "email_link" | "password_reset", token: string): Promise<string | undefined> {
    const rows = await this.sql<{ kind: string; user_id: string; expires: string }[]>`
      delete from app_tokens where token = ${token} returning kind, user_id, expires`;
    const t = rows[0];
    return t && t.kind === kind && Number(t.expires) > Date.now() ? t.user_id : undefined;
  }
}
