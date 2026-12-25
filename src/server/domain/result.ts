export type DomainErrorCode = "not_found" | "forbidden" | "validation" | "conflict" | "unauthorized";

export interface DomainError {
  code: DomainErrorCode;
  message: string;
  fields?: Record<string, string>;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: DomainError };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = (code: DomainErrorCode, message: string, fields?: Record<string, string>): Result<never> => ({
  ok: false,
  error: { code, message, fields },
});
