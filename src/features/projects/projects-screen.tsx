"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PeopleIcon } from "@/components/flagline/icons";
import { useToast } from "@/components/flagline/toast";
import type { ActionResult } from "@/server/actions";
import type { ProjectRow } from "@/server/queries";
import { createProjectAction, updateProjectAction } from "./actions";
import styles from "./projects.module.css";

type Member = { id: string; name: string };
type Editing = { project: ProjectRow | null } | null;

export interface ProjectsScreenProps {
  rows: ProjectRow[];
  agencyName: string;
  canManage: boolean;
  team: Member[];
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

export function ProjectsScreen({ rows, agencyName, canManage, team }: ProjectsScreenProps) {
  const [editing, setEditing] = useState<Editing>(null);

  return (
    <div className={styles.page}>
      <div className={styles.titlebar}>
        <div>
          <h1 className="h1">Projects</h1>
          <p className={styles.sub}>{agencyName}</p>
        </div>
        {canManage && (
          <button type="button" className="btn primary fab" onClick={() => setEditing({ project: null })}>
            Add project
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <div className={`panel ${styles.emptyPanel}`}>
          <p className="empty">No projects yet{canManage ? ". Add your first project to track its units and team." : "."}</p>
        </div>
      ) : (
        <div className={styles.grid}>
          {rows.map((p) => (
            <ProjectCard key={p.id} project={p} canManage={canManage} onEdit={() => setEditing({ project: p })} />
          ))}
        </div>
      )}

      {editing && <ProjectDialog editing={editing} team={team} onClose={() => setEditing(null)} />}
    </div>
  );
}

function ProjectCard({ project: p, canManage, onEdit }: { project: ProjectRow; canManage: boolean; onEdit: () => void }) {
  const pct = p.unitsTotal > 0 ? Math.round((p.unitsAvailable / p.unitsTotal) * 100) : 0;
  return (
    <section className={`panel ${styles.card}`}>
      <div className={styles.cardHead}>
        <h2 className={styles.name}>{p.name}</h2>
        {canManage && (
          <button type="button" className="btn small quiet" onClick={onEdit}>
            Edit
          </button>
        )}
      </div>

      <div className={styles.stats}>
        <div className={styles.stat}>
          <span className={`numeral ${styles.big}`}>{p.unitsAvailable}</span>
          <span className={styles.statLabel}>of {p.unitsTotal} units available</span>
        </div>
        <div className={styles.stat}>
          <span className={`numeral ${styles.big}`}>{p.members.length}</span>
          <span className={styles.statLabel}>
            <PeopleIcon size={14} /> on the team
          </span>
        </div>
      </div>

      <div className={styles.meter} role="img" aria-label={`${p.unitsAvailable} of ${p.unitsTotal} units available, ${p.unitsSold} sold`}>
        <span className={styles.meterFill} style={{ width: `${pct}%` }} />
      </div>
      <p className={styles.meterNote}>
        <b>{p.unitsSold}</b> sold · <b>{p.leadCount}</b> {p.leadCount === 1 ? "lead" : "leads"}
      </p>

      {p.members.length > 0 && (
        <div className={styles.members}>
          {p.members.map((m) => (
            <span key={m.id} className={styles.member} title={m.name}>
              <span className={styles.avatar} aria-hidden>
                {initials(m.name)}
              </span>
              {m.name}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

function ProjectDialog({ editing, team, onClose }: { editing: { project: ProjectRow | null }; team: Member[]; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const ref = useRef<HTMLDialogElement>(null);
  const p = editing.project;
  const [name, setName] = useState(p?.name ?? "");
  const [total, setTotal] = useState(p ? String(p.unitsTotal) : "");
  const [available, setAvailable] = useState(p ? String(p.unitsAvailable) : "");
  const [members, setMembers] = useState<Set<string>>(new Set(p?.members.map((m) => m.id)));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  // Open the native modal once on mount; the dialog's onClose clears the editing state.
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  const close = () => ref.current?.close();

  const toggle = (id: string) =>
    setMembers((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const submit = async () => {
    setPending(true);
    setErrors({});
    const input = { name, unitsTotal: total, unitsAvailable: available, memberIds: [...members] };
    const res: ActionResult = p ? await updateProjectAction(p.id, input) : await createProjectAction(input);
    setPending(false);
    if (!res.ok) {
      if (res.error.fields) setErrors(res.error.fields);
      if (!res.error.fields) toast(res.error.message);
      return;
    }
    toast(`${name.trim()} ${p ? "updated" : "added"}`, res.undoId);
    close();
    router.refresh();
  };

  return (
    <dialog
      ref={ref}
      className="dlg"
      aria-labelledby="project-dialog-title"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && close()}
    >
      <h2 id="project-dialog-title" className="h2" style={{ marginBottom: 14 }}>
        {p ? "Edit project" : "Add project"}
      </h2>
      <form
        className="dlg-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!pending) submit();
        }}
      >
        <label className="field">
          Project name
          <input value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={80} aria-invalid={!!errors.name} placeholder="e.g. Chapal Courtyard 3" />
          {errors.name && <span className="err">{errors.name}</span>}
        </label>

        <div className={styles.unitRow}>
          <label className="field">
            Total units
            <input value={total} onChange={(e) => setTotal(e.target.value)} inputMode="numeric" aria-invalid={!!errors.unitsTotal} placeholder="e.g. 120" />
            {errors.unitsTotal && <span className="err">{errors.unitsTotal}</span>}
          </label>
          <label className="field">
            Units available
            <input value={available} onChange={(e) => setAvailable(e.target.value)} inputMode="numeric" aria-invalid={!!errors.unitsAvailable} placeholder="e.g. 34" />
            {errors.unitsAvailable && <span className="err">{errors.unitsAvailable}</span>}
          </label>
        </div>

        <div className="field">
          <span className="lbl">Team members on this project</span>
          {team.length === 0 ? (
            <p className="hint">No agents yet. Add team members in your agency first.</p>
          ) : (
            <div className="chips">
              {team.map((m) => (
                <label key={m.id}>
                  <input type="checkbox" checked={members.has(m.id)} onChange={() => toggle(m.id)} />
                  {m.name}
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="dlg-actions">
          <button type="button" className="btn quiet" onClick={close}>
            Cancel
          </button>
          <button type="submit" className="btn primary" disabled={pending}>
            {pending ? "Saving…" : p ? "Save changes" : "Add project"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
