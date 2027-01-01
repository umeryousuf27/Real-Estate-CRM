import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { startSession } from "@/features/auth/actions";
import { consumeEmailLink } from "@/server/application/auth";
import { deps } from "@/server/infrastructure/container";

/** GET /auth/link?token= — the emailed sign-in link. Works once; a bad or used token goes back to sign in. */
export async function GET(req: NextRequest) {
  const res = await consumeEmailLink(deps(), req.nextUrl.searchParams.get("token") ?? "");
  if (!res.ok) redirect("/login?error=link");
  await startSession(res.value.id);
  redirect("/dashboard");
}
