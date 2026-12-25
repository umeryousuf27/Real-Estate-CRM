import { NextResponse } from "next/server";
import { getViewer } from "@/server/context";
import { errorResponse } from "@/server/http";

/** GET /api/v1/me — the signed-in user and agency. */
export async function GET() {
  const v = await getViewer();
  if (!v) return errorResponse({ code: "unauthorized", message: "Sign in first" });
  return NextResponse.json({ data: { user: v.user, agency: v.agency } });
}
