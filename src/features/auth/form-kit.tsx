"use client";
import { useRef, useState } from "react";
import styles from "./auth.module.css";

type Rules<K extends string> = Record<K, (v: string) => string>;

/**
 * Field state for the auth forms. Errors show once someone has left a field or tried to submit,
 * and clear as soon as the field is fixed (the prototype's rule).
 */
export function useFields<K extends string>(prefix: string, rules: Rules<K>, format: Partial<Record<K, (v: string) => string>> = {}) {
  const keys = Object.keys(rules) as K[];
  const [values, setValues] = useState(() => Object.fromEntries(keys.map((k) => [k, ""])) as Record<K, string>);
  const [errors, setErrors] = useState<Partial<Record<K, string>>>({});
  const refs = useRef<Partial<Record<K, HTMLInputElement | null>>>({});

  const setError = (k: K, msg: string) => setErrors((e) => ({ ...e, [k]: msg || undefined }));
  const id = (k: K) => `${prefix}-${k}`;

  const bind = (k: K, hint?: string) => ({
    id: id(k),
    name: k,
    value: values[k],
    ref: (el: HTMLInputElement | null) => {
      refs.current[k] = el;
    },
    "aria-invalid": !!errors[k],
    "aria-describedby": [hint, errors[k] && `${id(k)}-err`].filter(Boolean).join(" ") || undefined,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = e.target.value;
      setValues((s) => ({ ...s, [k]: v }));
      if (errors[k]) setError(k, rules[k](v));
    },
    onBlur: (e: React.FocusEvent<HTMLInputElement>) => {
      const v = e.target.value;
      if (!v) return;
      const f = format[k]?.(v) ?? v;
      if (f !== v) setValues((s) => ({ ...s, [k]: f }));
      setError(k, rules[k](f));
    },
  });

  /** Checks the given fields, shows their errors and focuses the first bad one. */
  const validate = (ks: K[]) => {
    const next = { ...errors };
    let first: K | undefined;
    for (const k of ks) {
      const msg = rules[k](values[k]);
      next[k] = msg || undefined;
      if (msg && !first) first = k;
    }
    setErrors(next);
    if (first) refs.current[first]?.focus();
    return !first;
  };

  /** Shows the server's per-field errors. False when none of them belong to this form. */
  const showServer = (fields?: Record<string, string>) => {
    const own = keys.filter((k) => fields?.[k]);
    if (!own.length) return false;
    setErrors((e) => ({ ...e, ...Object.fromEntries(own.map((k) => [k, fields![k]])) }));
    refs.current[own[0]]?.focus();
    return true;
  };

  return { values, errors, refs, bind, validate, setError, showServer, id };
}

/** A password input with a Show/Hide button inside it. */
export function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement> & { ref?: React.Ref<HTMLInputElement> }) {
  const [shown, setShown] = useState(false);
  return (
    <div className={styles.pw}>
      <input {...props} type={shown ? "text" : "password"} />
      <button type="button" aria-controls={props.id} aria-pressed={shown} onClick={() => setShown(!shown)}>
        {shown ? "Hide" : "Show"}
      </button>
    </div>
  );
}

/** Button content: the label, or a spinner and the busy label while the request runs. */
export function Busy({ on, label, children }: { on: boolean; label: string; children: React.ReactNode }) {
  return on ? (
    <>
      <span className={styles.spin} aria-hidden />
      {label}
    </>
  ) : (
    children
  );
}
