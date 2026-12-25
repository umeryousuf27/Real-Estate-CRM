import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { fieldErrors } from "@/contracts";
import type { Ctx, Deps } from "./application/ports";
import { getViewer } from "./context";
import type { DomainError, Result } from "./domain/result";
import { deps } from "./infrastructure/container";

/**
 * REST handler wrapper for /api/v1. Handlers stay thin: authenticate, parse, call one use case,
 * map the Result. Success is { data, undoId? }; failure is { error: { code, message, fields? } }.
 */

const STATUS: Record<DomainError["code"], number> = { not_found: 404, forbidden: 403, validation: 422, conflict: 409, unauthorized: 401 };

export function errorResponse(error: DomainError) {
  return NextResponse.json({ error }, { status: STATUS[error.code] });
}

type Handler<P> = (a: { req: NextRequest; ctx: Ctx; deps: Deps; params: P }) => Promise<Result<unknown> | Response> | Result<unknown> | Response;

export function route<P = Record<string, string>>(handler: Handler<P>) {
  return async (req: NextRequest, routeCtx: { params: Promise<P> }) => {
    const viewer = await getViewer();
    if (!viewer) return errorResponse({ code: "unauthorized", message: "Sign in first" });
    const params = (await routeCtx?.params) ?? ({} as P);
    const out = await handler({ req, ctx: viewer.ctx, deps: deps(), params });
    if (out instanceof Response) return out;
    if (!out.ok) return errorResponse(out.error);
    const v = out.value as { value?: unknown; undoId?: string } | unknown;
    // Use cases that change data return { value, undoId }; pass both through.
    if (v && typeof v === "object" && "undoId" in (v as object) && "value" in (v as object)) {
      const { value, undoId } = v as { value: unknown; undoId: string };
      return NextResponse.json({ data: value, undoId });
    }
    return NextResponse.json({ data: v });
  };
}

/** Parse a JSON body (or the query string for GET) against a contract. */
export async function parseBody<S extends z.ZodType>(req: NextRequest, schema: S): Promise<{ ok: true; data: z.infer<S> } | { ok: false; res: Response }> {
  let raw: unknown = {};
  try {
    raw = req.method === "GET" ? Object.fromEntries(req.nextUrl.searchParams) : await req.json();
  } catch {
    return { ok: false, res: errorResponse({ code: "validation", message: "The request body must be JSON" }) };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { ok: false, res: errorResponse({ code: "validation", message: "Check the highlighted fields", fields: fieldErrors(parsed.error) }) };
  return { ok: true, data: parsed.data };
}
