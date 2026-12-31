"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/flagline/toast";
import type { ActionResult } from "@/server/actions";
import type { SettingsView } from "@/server/queries";
import { updateAgencyAction, updateProfileAction } from "./actions";
import styles from "./settings.module.css";

const ROLE_LABEL: Record<string, string> = { owner: "Owner", manager: "Manager", agent: "Agent" };
const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

export function SettingsScreen({ view }: { view: SettingsView }) {
  return (
    <div className={styles.page}>
      <div>
        <h1 className="h1">Settings</h1>
        <p className={styles.sub}>{view.agency.name}</p>
      </div>

      <div className={styles.cols}>
        <ProfileCard me={view.me} />
        <AgencyCard agency={view.agency} canEdit={view.canEditAgency} />
      </div>

      <TeamCard team={view.team} />
    </div>
  );
}

function useSave(action: (input: Record<string, unknown>) => Promise<ActionResult>, ok: string) {
  const toast = useToast();
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const save = async (input: Record<string, unknown>) => {
    setPending(true);
    setErrors({});
    const res = await action(input);
    setPending(false);
    if (!res.ok) {
      if (res.error.fields) setErrors(res.error.fields);
      else toast(res.error.message);
      return;
    }
    toast(ok, res.undoId);
    router.refresh();
  };
  return { errors, pending, save };
}

function ProfileCard({ me }: { me: SettingsView["me"] }) {
  const [name, setName] = useState(me.name);
  const [phone, setPhone] = useState(me.phone);
  const { errors, pending, save } = useSave(updateProfileAction, "Profile saved");
  return (
    <section className="panel">
      <div className="panel-head">
        <h2 className="h2">Your profile</h2>
        <span className="tag">{ROLE_LABEL[me.role] ?? me.role}</span>
      </div>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          if (!pending) save({ name, phone });
        }}
      >
        <label className="field">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-invalid={!!errors.name} />
          {errors.name && <span className="err">{errors.name}</span>}
        </label>
        <label className="field">
          Mobile <span className="opt">optional</span>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="e.g. 300 1234567" aria-invalid={!!errors.phone} />
          {errors.phone && <span className="err">{errors.phone}</span>}
        </label>
        <div className={styles.readonly}>
          <span className={styles.roLabel}>Email</span>
          <span>{me.email}</span>
        </div>
        <div className={styles.actions}>
          <button type="submit" className="btn primary" disabled={pending}>
            {pending ? "Saving…" : "Save profile"}
          </button>
        </div>
      </form>
    </section>
  );
}

function AgencyCard({ agency, canEdit }: { agency: SettingsView["agency"]; canEdit: boolean }) {
  const [name, setName] = useState(agency.name);
  const [phone, setPhone] = useState(agency.phone);
  const { errors, pending, save } = useSave(updateAgencyAction, "Agency saved");
  if (!canEdit) {
    return (
      <section className="panel">
        <div className="panel-head">
          <h2 className="h2">Agency</h2>
        </div>
        <div className={styles.readonly}>
          <span className={styles.roLabel}>Name</span>
          <span>{agency.name}</span>
        </div>
        <div className={styles.readonly}>
          <span className={styles.roLabel}>Mobile</span>
          <span>{agency.phone}</span>
        </div>
        <p className="note" style={{ marginTop: 8 }}>
          Only the owner can edit the agency.
        </p>
      </section>
    );
  }
  return (
    <section className="panel">
      <div className="panel-head">
        <h2 className="h2">Agency</h2>
      </div>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          if (!pending) save({ name, phone });
        }}
      >
        <label className="field">
          Agency name
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} aria-invalid={!!errors.name} />
          {errors.name && <span className="err">{errors.name}</span>}
        </label>
        <label className="field">
          Mobile
          <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="e.g. 300 1234567" aria-invalid={!!errors.phone} />
          {errors.phone && <span className="err">{errors.phone}</span>}
        </label>
        <div className={styles.actions}>
          <button type="submit" className="btn primary" disabled={pending}>
            {pending ? "Saving…" : "Save agency"}
          </button>
        </div>
      </form>
    </section>
  );
}

function TeamCard({ team }: { team: SettingsView["team"] }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2 className="h2">Team</h2>
        <p>
          {team.length} {team.length === 1 ? "member" : "members"}
        </p>
      </div>
      <ul className={styles.team}>
        {team.map((m) => (
          <li key={m.id} className={styles.member}>
            <span className={styles.avatar} aria-hidden>
              {initials(m.name)}
            </span>
            <div className={styles.who}>
              <strong>{m.name}</strong>
              <span className="meta">{m.email}</span>
            </div>
            <span className="tag">{ROLE_LABEL[m.role] ?? m.role}</span>
            <span className={styles.leadCount}>
              {m.leadCount} {m.leadCount === 1 ? "lead" : "leads"}
            </span>
          </li>
        ))}
      </ul>
      <p className="note" style={{ marginTop: 12 }}>
        Adding and removing team members is coming with the invite flow.
      </p>
    </section>
  );
}
