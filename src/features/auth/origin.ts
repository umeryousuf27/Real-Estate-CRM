import "server-only";
import { headers } from "next/headers";

/** The origin for links in emails. shortcut: trusts the Host headers when APP_ORIGIN is unset; set APP_ORIGIN in production. */
export async function linkOrigin() {
  if (process.env.APP_ORIGIN) return process.env.APP_ORIGIN;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
}
