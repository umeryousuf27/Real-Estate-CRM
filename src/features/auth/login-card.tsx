"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { FieldError, FormAlert } from "@/components/flagline/field";
import { Tabs } from "@/components/flagline/tabs";
import type { ActionResult } from "@/server/actions";
import { createAgencyAction, requestEmailLinkAction, requestPasswordResetAction, signInAction } from "./actions";
import styles from "./auth.module.css";
import { checks, formatMobile } from "./checks";
import { Busy, PasswordInput, useFields } from "./form-kit";

type Tab = "in" | "up";
type Pending = "in" | "link" | "forgot" | "up" | null;

const COPY: Record<Tab, { title: string; lede: string; doc: string }> = {
  in: { title: "Your agency's pipeline", lede: "Today's leads, follow-ups and site visits", doc: "Sign in" },
  up: { title: "Start your agency", lede: "Set up Provia. You become the owner.", doc: "Create agency" },
};

/** True when the action redirected (success) or there is nothing to show. */
const done = (r: ActionResult | undefined): r is undefined | Extract<ActionResult, { ok: true }> => !r || r.ok;

export function LoginCard({ initialAlert }: { initialAlert?: string }) {
  const [tab, setTab] = useState<Tab>("in");
  const [busy, setBusy] = useState<Pending>(null);
  const [inAlert, setInAlert] = useState(initialAlert);
  const [upAlert, setUpAlert] = useState<string>();
  const [sent, setSent] = useState<{ title: string; text: string } | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const sentShown = useRef(false);
  const mounted = useRef(false);

  const fin = useFields("in", { email: checks.email, password: checks.password });
  const fup = useFields("up", { agency: checks.agency, phone: checks.phone, email: checks.email, password: checks.newPassword }, { phone: formatMobile });

  // Each tab change replays the panel's entrance and updates the title and the address (#create opens sign-up).
  useLayoutEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      // The hash never reaches the server, so the first client render starts on Sign in and switches here.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (location.hash === "#create") return setTab("up");
    }
    const el = panel.current;
    if (el) {
      el.classList.remove("enter");
      void el.offsetWidth;
      el.classList.add("enter");
    }
    document.title = `${COPY[tab].doc} · Provia CRM`;
    history.replaceState(history.state, "", tab === "up" ? "#create" : location.pathname + location.search);
  }, [tab]);

  // The sent panel takes focus; going back selects the email to change it.
  useEffect(() => {
    if (sent) back.current?.focus();
    else if (sentShown.current) fin.refs.current.email?.select();
    sentShown.current = !!sent;
  }, [sent, fin.refs]);

  const showError = (r: Extract<ActionResult, { ok: false }>, fields: typeof fin | typeof fup, alert: (m: string) => void) => {
    if (!fields.showServer(r.error.fields)) alert(r.error.message);
  };

  async function onSignIn(e: React.FormEvent) {
    e.preventDefault();
    setInAlert(undefined);
    if (!fin.validate(["email", "password"])) return;
    setBusy("in");
    const r = await signInAction(fin.values);
    if (done(r)) return; // redirected to the dashboard; stay busy until it opens
    setBusy(null);
    if (r.error.code === "unauthorized") {
      setInAlert(r.error.message);
      fin.refs.current.password?.select();
    } else showError(r, fin, setInAlert);
  }

  async function onEmailOnly(kind: "link" | "forgot") {
    setInAlert(undefined);
    fin.setError("password", "");
    if (!fin.validate(["email"])) return;
    setBusy(kind);
    const email = fin.values.email.trim();
    const r = await (kind === "link" ? requestEmailLinkAction : requestPasswordResetAction)(email);
    setBusy(null);
    if (!r.ok) return showError(r, fin, setInAlert);
    setSent(
      kind === "link"
        ? { title: "Check your email", text: `We sent a sign-in link to ${email}. It works once, for the next hour.` }
        : { title: "Reset your password", text: `We sent a link to ${email} to choose a new password.` },
    );
  }

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setUpAlert(undefined);
    if (!fup.validate(["agency", "phone", "email", "password"])) return;
    setBusy("up");
    const r = await createAgencyAction(fup.values);
    if (done(r)) return;
    setBusy(null);
    showError(r, fup, setUpAlert);
  }

  return (
    <main className={styles.card}>
      <div>
        <h1 className="h1">{COPY[tab].title}</h1>
        <p className={styles.lede}>{COPY[tab].lede}</p>
      </div>

      <div className={styles.tabsWrap}>
        <Tabs
          label="Sign in or create an agency"
          panelId="auth-panel"
          value={tab}
          onChange={setTab}
          items={[
            { key: "in", label: "Sign in" },
            { key: "up", label: "Create agency" },
          ]}
        />
      </div>

      <div role="tabpanel" id="auth-panel" aria-labelledby={`tab-${tab}`} ref={panel} className="enter">
        <div hidden={tab !== "in"}>
          <form className={styles.form} method="post" onSubmit={onSignIn} noValidate hidden={!!sent}>
            <FormAlert message={inAlert} />
            <div className="field">
              <label htmlFor={fin.id("email")}>Email</label>
              <input {...fin.bind("email")} type="email" autoComplete="email" inputMode="email" required />
              <FieldError id={fin.id("email")} message={fin.errors.email} />
            </div>
            <div className="field">
              <label htmlFor={fin.id("password")}>Password</label>
              <PasswordInput {...fin.bind("password")} autoComplete="current-password" required />
              <FieldError id={fin.id("password")} message={fin.errors.password} />
              <button type="button" className={`${styles.link} ${styles.forgot}`} disabled={!!busy} onClick={() => onEmailOnly("forgot")}>
                <Busy on={busy === "forgot"} label="Sending">
                  Forgot password?
                </Busy>
              </button>
            </div>
            <button className={`btn primary ${styles.wide}`} disabled={!!busy}>
              <Busy on={busy === "in"} label="Signing in">
                Sign in
              </Busy>
            </button>
            <div className={styles.or}>or</div>
            <button type="button" className={`btn ${styles.wide}`} disabled={!!busy} onClick={() => onEmailOnly("link")}>
              <Busy on={busy === "link"} label="Sending link">
                Email me a sign-in link
              </Busy>
            </button>
          </form>
          {sent && (
            <div className={`${styles.sent} enter`} role="status">
              <h2>
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden>
                  <rect x="2" y="4" width="14" height="10" rx="1.5" />
                  <path d="M2.5 4.8L9 10l6.5-5.2" />
                </svg>
                <span>{sent.title}</span>
              </h2>
              <p>{sent.text}</p>
              <button type="button" className={styles.link} ref={back} onClick={() => setSent(null)}>
                Use a different email
              </button>
            </div>
          )}
        </div>

        <div hidden={tab !== "up"}>
          <form className={styles.form} method="post" onSubmit={onCreate} noValidate>
            <FormAlert message={upAlert} />
            <div className="field">
              <label htmlFor={fup.id("agency")}>Agency name</label>
              <input {...fup.bind("agency")} autoComplete="organization" required maxLength={80} placeholder="e.g. Provia Properties" />
              <FieldError id={fup.id("agency")} message={fup.errors.agency} />
            </div>
            <div className="field">
              <label htmlFor={fup.id("phone")}>Mobile number</label>
              <div className={styles.tel}>
                <span aria-hidden>+92</span>
                <input {...fup.bind("phone", "up-phone-hint")} type="tel" inputMode="numeric" autoComplete="tel-national" required placeholder="300 1234567" maxLength={13} />
              </div>
              <p className="hint" id="up-phone-hint">
                Pakistan (+92) mobile, used for WhatsApp. Starting with 0 is fine.
              </p>
              <FieldError id={fup.id("phone")} message={fup.errors.phone} />
            </div>
            <div className="field">
              <label htmlFor={fup.id("email")}>Email</label>
              <input {...fup.bind("email")} type="email" autoComplete="email" inputMode="email" required />
              <FieldError id={fup.id("email")} message={fup.errors.email} />
            </div>
            <div className="field">
              <label htmlFor={fup.id("password")}>Password</label>
              <PasswordInput {...fup.bind("password", "up-password-hint")} autoComplete="new-password" required minLength={8} />
              <p className="hint" id="up-password-hint">
                At least 8 characters
              </p>
              <FieldError id={fup.id("password")} message={fup.errors.password} />
            </div>
            <button className={`btn primary ${styles.wide}`} disabled={!!busy}>
              <Busy on={busy === "up"} label="Creating your agency">
                Create agency
              </Busy>
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
