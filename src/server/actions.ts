import "server-only";
import type { z } from "zod";
import { fieldErrors } from "@/contracts";
import type { Ctx, Deps } from "./application/ports";
import { requireViewer } from "./context";
import type { DomainError, Result } from "./domain/result";
import { deps } from "./infrastructure/container";

/**
 * Helpers for server actions (the web UI's write path). An action parses its input with a contract,
 * calls one use case and returns an ActionResult the client can render or undo.
 */
export type ActionResult<T = unknown> = { ok: true; data: T; undoId?: string } | { ok: false; error: DomainError };

export async function withViewer<T>(fn: (ctx: Ctx, d: Deps) => Result<T> | Promise<Result<T>>): Promise<ActionResult<unknown>> {
  const { ctx } = await requireViewer();
  const res = await fn(ctx, deps());
  return toAction(res);
}

export function toAction<T>(res: Result<T>): ActionResult<unknown> {
  if (!res.ok) return { ok: false, error: res.error };
  const v = res.value as unknown;
  if (v && typeof v === "object" && "undoId" in (v as object) && "value" in (v as object)) {
    const { value, undoId } = v as { value: unknown; undoId: string };
    return { ok: true, data: value, undoId };
  }
  return { ok: true, data: v };
}

export function parseInput<S extends z.ZodType>(schema: S, raw: unknown): { ok: true; data: z.infer<S> } | { ok: false; result: ActionResult<never> } {
  const parsed = schema.safeParse(raw);
  if (parsed.success) return { ok: true, data: parsed.data };
  return { ok: false, result: { ok: false, error: { code: "validation", message: "Check the highlighted fields", fields: fieldErrors(parsed.error) } } };
}
