"use client";
import Link from "next/link";
import { useState } from "react";
import { FieldError, FormAlert } from "@/components/flagline/field";
import { resetPasswordAction } from "./actions";
import styles from "./auth.module.css";
import { checks } from "./checks";
import { Busy, PasswordInput, useFields } from "./form-kit";

const EXPIRED = "That reset link has expired or was already used. Ask for a new one.";

/** /login/reset?token=: choose a new password, then go straight to the dashboard. */
export function ResetCard({ token }: { token: string }) {
  const [busy, setBusy] = useState(false);
  const [alert, setAlert] = useState(token ? undefined : EXPIRED);
  const f = useFields("reset", { password: checks.newPassword });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAlert(undefined);
    if (!f.validate(["password"])) return;
    setBusy(true);
    const r = await resetPasswordAction(token, f.values.password);
    if (!r || r.ok) return; // redirected to the dashboard
    setBusy(false);
    if (!f.showServer(r.error.fields)) setAlert(r.error.fields?.token ? EXPIRED : r.error.message);
  }

  return (
    <main className={styles.card}>
      <div>
        <h1 className="h1">Choose a new password</h1>
        <p className={styles.lede}>You&apos;ll be signed in when it&apos;s saved.</p>
      </div>
      <form className={`${styles.form} enter`} method="post" onSubmit={onSubmit} noValidate>
        <FormAlert message={alert} />
        {token && (
          <>
            <div className="field">
              <label htmlFor={f.id("password")}>New password</label>
              <PasswordInput {...f.bind("password", "reset-password-hint")} autoComplete="new-password" required minLength={8} />
              <p className="hint" id="reset-password-hint">
                At least 8 characters
              </p>
              <FieldError id={f.id("password")} message={f.errors.password} />
            </div>
            <button className={`btn primary ${styles.wide}`} disabled={busy}>
              <Busy on={busy} label="Saving">
                Save password
              </Busy>
            </button>
          </>
        )}
        <Link href="/login" className={styles.link}>
          Back to sign in
        </Link>
      </form>
    </main>
  );
}
