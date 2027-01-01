import { NextResponse, type NextRequest } from "next/server";
import { signInInput } from "@/contracts";
import { signIn } from "@/server/application/auth";
import { errorResponse, parseBody } from "@/server/http";
import { deps } from "@/server/infrastructure/container";
import { signSession } from "@/server/infrastructure/security";

/** POST /api/v1/auth/sign-in — returns a bearer token for API clients. */
export async function POST(req: NextRequest) {
  const body = await parseBody(req, signInInput);
  if (!body.ok) return body.res;
  const res = await signIn(deps(), body.data.email, body.data.password);
  if (!res.ok) return errorResponse(res.error);
  return NextResponse.json({ data: { token: signSession(res.value.id), user: { id: res.value.id, name: res.value.name, role: res.value.role } } });
}
