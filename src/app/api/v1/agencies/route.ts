import { NextResponse, type NextRequest } from "next/server";
import { createAgencyInput } from "@/contracts";
import { createAgencyWithOwner } from "@/server/application/auth";
import { errorResponse, parseBody } from "@/server/http";
import { deps } from "@/server/infrastructure/container";
import { signSession } from "@/server/infrastructure/security";

/** POST /api/v1/agencies — creates an agency and its owner; returns a bearer token like sign-in. No session needed. */
export async function POST(req: NextRequest) {
  const body = await parseBody(req, createAgencyInput);
  if (!body.ok) return body.res;
  const res = await createAgencyWithOwner(deps(), body.data, new Date());
  if (!res.ok) return errorResponse(res.error);
  const { agency, user } = res.value;
  return NextResponse.json(
    { data: { token: signSession(user.id), user: { id: user.id, name: user.name, role: user.role }, agency: { id: agency.id, name: agency.name } } },
    { status: 201 },
  );
}
