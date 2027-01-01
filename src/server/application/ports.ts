import type { Activity, Agency, FollowUp, Lead, Meeting, Note, Project, Role, User } from "../domain/types";

export interface Tables {
  agencies: Agency;
  users: User;
  projects: Project;
  leads: Lead;
  followUps: FollowUp;
  meetings: Meeting;
  activities: Activity;
  notes: Note;
}
export type TableName = keyof Tables;

/** Writes inside one transaction. Every write is recorded so the whole change can be undone. */
export interface Tx {
  put<K extends TableName>(table: K, row: Tables[K]): void;
  remove<K extends TableName>(table: K, id: string): void;
}

/**
 * The persistence port. The in-memory adapter implements it today; a Supabase adapter implements it
 * once the database is connected. Use cases depend on this interface only.
 */
export interface DataStore {
  newId(): string;
  get<K extends TableName>(table: K, id: string): Promise<Tables[K] | undefined>;
  /** Rows of one agency (agencies: all rows). */
  list<K extends TableName>(table: K, agencyId?: string): Promise<Tables[K][]>;
  findUserByEmail(email: string): Promise<User | undefined>;
  /** The callback stays synchronous — read what it needs before calling transaction, then only put/remove inside. */
  transaction<T>(agencyId: string, fn: (tx: Tx) => T): Promise<{ value: T; undoId: string }>;
  /** Restores every row the transaction touched. False if the undo has expired or belongs to another agency. */
  undo(agencyId: string, undoId: string): Promise<boolean>;
  /** One-time tokens for email sign-in links and password resets. */
  issueToken(kind: "email_link" | "password_reset", userId: string, ttlMs: number): Promise<string>;
  consumeToken(kind: "email_link" | "password_reset", token: string): Promise<string | undefined>;
}

export interface PasswordHasher {
  hash(password: string): string;
  verify(password: string, hash: string): boolean;
}

/** Sends email in production (Supabase Auth); the in-memory adapter logs links to the server console. */
export interface Mailer {
  send(to: string, subject: string, link: string): void;
}

export interface Deps {
  db: DataStore;
  passwords: PasswordHasher;
  mailer: Mailer;
}

/** Who is acting, for which agency, and when. Every use case receives it. */
export interface Ctx {
  agencyId: string;
  userId: string;
  role: Role;
  now: Date;
}
