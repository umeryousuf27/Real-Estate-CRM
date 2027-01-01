import { NextResponse, type NextRequest } from "next/server";
import { resetPasswordInput } from "@/contracts";
import { resetPassword } from "@/server/application/auth";
import { errorResponse, parseBody } from "@/server/http";
import { deps } from "@/server/infrastructure/container";
import { signSession } from "@/server/infrastructure/security";

/** POST /api/v1/auth/password-reset/confirm {token, password} — sets the new password; returns a bearer token like sign-in. */
export async function POST(req: NextRequest) {
  const body = await parseBody(req, resetPasswordInput);
  if (!body.ok) return body.res;
  const res = await resetPassword(deps(), body.data.token, body.data.password, new Date());
  if (!res.ok) return errorResponse(res.error);
  return NextResponse.json({ data: { token: signSession(res.value.id), user: { id: res.value.id, name: res.value.name, role: res.value.role } } });
}
