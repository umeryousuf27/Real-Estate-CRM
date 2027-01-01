import { randomBytes, randomUUID } from "node:crypto";
import type { DataStore, TableName, Tables, Tx } from "../application/ports";

type Rows = { [K in TableName]: Map<string, Tables[K]> };

interface UndoRecord {
  agencyId: string;
  expires: number;
  before: { table: TableName; id: string; row: unknown }[];
}

const UNDO_TTL_MS = 2 * 60 * 1000;

/**
 * In-memory adapter for the DataStore port. Data lives until the server restarts.
 * shortcut: single-process, no persistence; replace with the Supabase adapter (same port) once the database is connected.
 */
export class MemoryStore implements DataStore {
  private rows: Rows = {
    agencies: new Map(),
    users: new Map(),
    projects: new Map(),
    leads: new Map(),
    followUps: new Map(),
    meetings: new Map(),
    activities: new Map(),
    notes: new Map(),
  };
  private undos = new Map<string, UndoRecord>();
  private tokens = new Map<string, { kind: string; userId: string; expires: number }>();

  newId() {
    return randomUUID();
  }

  async get<K extends TableName>(table: K, id: string): Promise<Tables[K] | undefined> {
    const row = (this.rows[table] as Map<string, Tables[K]>).get(id);
    return row ? structuredClone(row) : undefined;
  }

  async list<K extends TableName>(table: K, agencyId?: string): Promise<Tables[K][]> {
    const all = [...(this.rows[table] as Map<string, Tables[K]>).values()];
    const rows = agencyId === undefined || table === "agencies" ? all : all.filter((r) => (r as { agencyId: string }).agencyId === agencyId);
    return rows.map((r) => structuredClone(r));
  }

  async findUserByEmail(email: string) {
    const e = email.trim().toLowerCase();
    const u = [...this.rows.users.values()].find((x) => x.email === e);
    return u ? structuredClone(u) : undefined;
  }

  async transaction<T>(agencyId: string, fn: (tx: Tx) => T): Promise<{ value: T; undoId: string }> {
    const before: UndoRecord["before"] = [];
    const seen = new Set<string>();
    const remember = (table: TableName, id: string) => {
      const key = `${table}:${id}`;
      if (seen.has(key)) return;
      seen.add(key);
      const cur = (this.rows[table] as Map<string, unknown>).get(id);
      before.push({ table, id, row: cur === undefined ? undefined : structuredClone(cur) });
    };
    const tx: Tx = {
      put: (table, row) => {
        remember(table, row.id);
        (this.rows[table] as Map<string, unknown>).set(row.id, structuredClone(row));
      },
      remove: (table, id) => {
        remember(table, id);
        (this.rows[table] as Map<string, unknown>).delete(id);
      },
    };
    // All-or-nothing: if fn throws, restore what was written so far.
    try {
      const value = fn(tx);
      const undoId = randomBytes(16).toString("hex");
      this.undos.set(undoId, { agencyId, expires: Date.now() + UNDO_TTL_MS, before });
      this.sweep();
      return { value, undoId };
    } catch (e) {
      this.restore(before);
      throw e;
    }
  }

  async undo(agencyId: string, undoId: string) {
    const rec = this.undos.get(undoId);
    if (!rec || rec.agencyId !== agencyId || rec.expires < Date.now()) return false;
    this.undos.delete(undoId);
    this.restore(rec.before);
    return true;
  }

  private restore(before: UndoRecord["before"]) {
    for (const { table, id, row } of [...before].reverse()) {
      const map = this.rows[table] as Map<string, unknown>;
      if (row === undefined) map.delete(id);
      else map.set(id, structuredClone(row));
    }
  }

  async issueToken(kind: "email_link" | "password_reset", userId: string, ttlMs: number) {
    const token = randomBytes(24).toString("base64url");
    this.tokens.set(token, { kind, userId, expires: Date.now() + ttlMs });
    return token;
  }

  async consumeToken(kind: "email_link" | "password_reset", token: string) {
    const t = this.tokens.get(token);
    this.tokens.delete(token);
    return t && t.kind === kind && t.expires > Date.now() ? t.userId : undefined;
  }

  /** Seeding bypasses undo. */
  seed<K extends TableName>(table: K, row: Tables[K]) {
    (this.rows[table] as Map<string, Tables[K]>).set(row.id, row);
  }

  private sweep() {
    const now = Date.now();
    for (const [k, v] of this.undos) if (v.expires < now) this.undos.delete(k);
  }
}
