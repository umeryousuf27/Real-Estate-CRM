import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Ctx } from "./application/ports";
import type { Agency, User } from "./domain/types";
import { deps } from "./infrastructure/container";
import { SESSION_COOKIE, verifySession } from "./infrastructure/security";

export interface Viewer {
  ctx: Ctx;
  user: Omit<User, "passwordHash">;
  agency: Agency;
}

async function viewerFor(userId: string | null): Promise<Viewer | null> {
  if (!userId) return null;
  const d = deps();
  const user = await d.db.get("users", userId);
  const agency = user && (await d.db.get("agencies", user.agencyId));
  if (!user || !agency) return null;
  const { passwordHash: _hash, ...safe } = user;
  void _hash;
  return { ctx: { agencyId: user.agencyId, userId: user.id, role: user.role, now: new Date() }, user: safe, agency };
}

/** The signed-in viewer from the session cookie or a REST bearer token, or null. */
export async function getViewer(): Promise<Viewer | null> {
  const bearer = (await headers()).get("authorization")?.replace(/^Bearer\s+/i, "");
  const token = bearer || (await cookies()).get(SESSION_COOKIE)?.value;
  return await viewerFor(verifySession(token));
}

/** For pages and server actions: the viewer, or a redirect to sign in. */
export async function requireViewer(): Promise<Viewer> {
  const v = await getViewer();
  if (!v) redirect("/login");
  return v;
}
