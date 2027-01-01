import { NextResponse, type NextRequest } from "next/server";
import { emailOnlyInput } from "@/contracts";
import { linkOrigin } from "@/features/auth/origin";
import { requestEmailLink } from "@/server/application/auth";
import { errorResponse, parseBody } from "@/server/http";
import { deps } from "@/server/infrastructure/container";

/** POST /api/v1/auth/email-link {email} — emails a one-time sign-in link. Same answer whether or not the account exists. */
export async function POST(req: NextRequest) {
  const body = await parseBody(req, emailOnlyInput);
  if (!body.ok) return body.res;
  const res = await requestEmailLink(deps(), body.data.email, await linkOrigin());
  return res.ok ? NextResponse.json({ data: null }) : errorResponse(res.error);
}
