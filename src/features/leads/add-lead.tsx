"use client";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { FieldError, FormAlert } from "@/components/flagline/field";
import { PlusIcon } from "@/components/flagline/icons";
import type { DomainError } from "@/server/domain/result";
import { SOURCE_LABEL, SOURCES } from "@/server/domain/types";
import { createLeadAction } from "./actions";
import styles from "./leads.module.css";

type Option = { id: string; name: string };

/** The floating Add lead button and its quick-add dialog. "Full form" goes to the complete lead form. */
export function AddLead({ projects, agents, canAssign, away, onAdded }: { projects: Option[]; agents: Option[]; canAssign: boolean; away: boolean; onAdded: (name: string, undoId?: string) => void }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<DomainError>();
  const [pending, start] = useTransition();
  const fields = error?.fields ?? {};

  const open = () => {
    form.current?.reset();
    setError(undefined);
    dlg.current?.showModal();
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const input = Object.fromEntries(new FormData(e.currentTarget));
    start(async () => {
      const res = await createLeadAction(input);
      if (!res.ok) return setError(res.error);
      dlg.current?.close();
      onAdded(String(input.name).trim(), res.undoId);
    });
  };

  const attrs = (key: string) => (fields[key] ? { "aria-invalid": true as const, "aria-describedby": `add-${key}-err` } : {});

  return (
    <>
      <button type="button" className={`btn primary ${styles.fab} ${away ? styles.away : ""}`} onClick={open} tabIndex={away ? -1 : undefined}>
        <PlusIcon />
        Add lead
      </button>
      <dialog ref={dlg} className={`dlg ${styles.dlg}`} aria-labelledby="addTitle">
        <form ref={form} className={styles.dlgForm} onSubmit={submit}>
          <h2 id="addTitle">Add lead</h2>
          {error && !error.fields && (
            <div className={styles.wide}>
              <FormAlert message={error.message} />
            </div>
          )}
          <label className={styles.wide}>
            Name
            <input name="name" required maxLength={60} autoComplete="off" {...attrs("name")} />
            <FieldError id="add-name" message={fields.name} />
          </label>
          <label>
            Phone
            <input name="phone" type="tel" inputMode="tel" maxLength={16} placeholder="0300 1234567" autoComplete="off" {...attrs("phone")} />
            <FieldError id="add-phone" message={fields.phone} />
          </label>
          <label>
            Project
            <select name="projectId" {...attrs("projectId")}>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <FieldError id="add-projectId" message={fields.projectId} />
          </label>
          <label>
            Source
            <select name="source">
              {SOURCES.map((s) => (
                <option key={s} value={s}>
                  {SOURCE_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          {canAssign && (
            <label>
              Agent
              <select name="assignedTo" {...attrs("assignedTo")}>
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <FieldError id="add-assignedTo" message={fields.assignedTo} />
            </label>
          )}
          <label>
            Qualification
            <select name="qualified">
              <option value="1">Qualified</option>
              <option value="">Non-qualified</option>
            </select>
          </label>
          <label>
            Temperature
            <select name="temperature">
              <option value="warm">Warm</option>
              <option value="hot">Hot</option>
              <option value="cold">Cold</option>
            </select>
          </label>
          <div className={styles.actions}>
            <Link className={`btn ${styles.fullForm}`} href="/leads/new">
              Full form
            </Link>
            <button type="button" className="btn" onClick={() => dlg.current?.close()}>
              Cancel
            </button>
            <button className="btn primary" disabled={pending}>
              Save lead
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
