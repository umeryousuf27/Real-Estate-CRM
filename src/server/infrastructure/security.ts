import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { Mailer, PasswordHasher } from "../application/ports";

export const scryptHasher: PasswordHasher = {
  hash(password) {
    const salt = randomBytes(16).toString("hex");
    return `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
  },
  verify(password, stored) {
    const [salt, hash] = stored.split(":");
    if (!salt || !hash) return false;
    const a = Buffer.from(hash, "hex");
    const b = scryptSync(password, salt, 32);
    return a.length === b.length && timingSafeEqual(a, b);
  },
};

/** shortcut: logs links instead of sending email; Supabase Auth sends the real emails once connected. */
export const consoleMailer: Mailer = {
  send(to, subject, link) {
    console.info(`[mail] to ${to}: ${subject}\n        ${link}`);
  },
};

// Checked on use, not at import, so `next build` works without the secret.
function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s && process.env.NODE_ENV === "production" && process.env.ALLOW_DEV_SECRET !== "1") throw new Error("SESSION_SECRET must be set in production");
  return s ?? "pruvia-dev-only-secret-change-me";
}

const SESSION_DAYS = 30;

/** Signed session token: base64url(payload).signature. Used as the cookie and as the REST bearer token. */
export function signSession(userId: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp: now + SESSION_DAYS * 864e5 })).toString("base64url");
  const sig = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySession(token: string | undefined, now = Date.now()): string | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", secret()).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const { uid, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    return typeof uid === "string" && typeof exp === "number" && exp > now ? uid : null;
  } catch {
    return null;
  }
}

export const SESSION_COOKIE = "pruvia_session";
export const SESSION_MAX_AGE = SESSION_DAYS * 86400;
