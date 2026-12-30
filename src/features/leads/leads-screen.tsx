"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useLayoutEffect, useOptimistic, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { LeadFilters } from "@/contracts";
import { FlagIcon, SortIcon } from "@/components/flagline/icons";
import { ProjectTag, TempMark, WhatsAppButton } from "@/components/flagline/lead";
import { ghostOut, prefersReducedMotion, useCountRoll, useFlip, withViewTransition } from "@/components/flagline/motion";
import { useToast } from "@/components/flagline/toast";
import type { ActionResult } from "@/server/actions";
import { timeAgo } from "@/server/domain/time";
import { SOURCE_LABEL, SOURCES, STAGE_LABEL, STAGES, TEMPERATURE_LABEL, TEMPERATURES, type Stage } from "@/server/domain/types";
import type { LeadRow } from "@/server/queries";
import { bulkMoveAction, deleteLeadAction, markVisitDoneAction, moveStageAction } from "./actions";
import { AddLead } from "./add-lead";
import { LeadMenu } from "./lead-menu";
import { activeFilters, toQuery, type View } from "./filters";
import styles from "./leads.module.css";

type Option = { id: string; name: string };
type Patch = { ids: string[]; stage?: Stage; visited?: boolean; gone?: boolean };

export interface LeadsScreenProps {
  rows: LeadRow[];
  total: number;
  filters: LeadFilters;
  view: View;
  now: Date;
  agencyName: string;
  canAssign: boolean;
  projects: Option[];
  agents: Option[];
}

const EMPTY = { q: undefined, stage: undefined, projectId: undefined, source: undefined, qualified: undefined, temperature: undefined };

const applyPatch = (rows: LeadRow[], p: Patch): LeadRow[] =>
  rows.flatMap((r) =>
    !p.ids.includes(r.id)
      ? [r]
      : p.gone
        ? []
        : [{ ...r, stage: p.stage ?? r.stage, visited: p.visited ?? r.visited, temperature: p.visited ? "hot" : r.temperature, lastActivityAt: new Date() }],
  );

export function LeadsScreen(props: LeadsScreenProps) {
  const { rows, total, filters, now, canAssign } = props;
  const router = useRouter();
  const toast = useToast();
  const flip = useFlip<HTMLDivElement>();
  const { capture } = flip;
  const search = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState<LeadFilters>(filters);
  const [view, setView] = useState<View>(props.view);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkStage, setBulkStage] = useState<Stage>("new");
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<Stage | null>(null);
  const [shown, patch] = useOptimistic(rows, applyPatch);

  // The URL holds filters and sort: change them here, navigate after a short pause while typing.
  const navigated = useRef(toQuery(filters));
  const lastQ = useRef(filters.q);
  useEffect(() => {
    const target = toQuery(query);
    if (target === navigated.current) return;
    const typing = query.q !== lastQ.current;
    lastQ.current = query.q;
    const t = setTimeout(() => {
      navigated.current = target;
      capture();
      startTransition(() => router.replace(`/leads${toQuery(query, view)}`, { scroll: false }));
    }, typing ? 250 : 0);
    return () => clearTimeout(t);
  }, [query, view, router, capture]);

  // Someone else changed the URL (the sidebar's Leads link, back/forward): follow it. Our own
  // navigations are told apart by the ref, which only marks them and never drives the render.
  const propKey = toQuery(filters);
  const [seenKey, setSeenKey] = useState(propKey);
  if (propKey !== seenKey) {
    setSeenKey(propKey);
    /* eslint-disable react-hooks/refs */
    if (propKey !== navigated.current) {
      navigated.current = propKey;
      setQuery(filters);
    }
    /* eslint-enable react-hooks/refs */
  }

  // Rows and cards that arrive after the first paint fade in; the ones that stay glide (useFlip).
  const seen = useRef<{ view: View; ids: Set<string> } | null>(null);
  useLayoutEffect(() => {
    const els = [...(flip.ref.current?.querySelectorAll<HTMLElement>("[data-flip]") ?? [])];
    const prev = seen.current;
    if (prev && prev.view === view && !prefersReducedMotion()) els.forEach((el) => !prev.ids.has(el.dataset.flip!) && el.classList.add("enter"));
    seen.current = { view, ids: new Set(els.map((el) => el.dataset.flip!)) };
  });

  // The toast's Undo restores rows from the server; measure first so they glide back.
  useEffect(() => {
    const onClick = (e: MouseEvent) => (e.target as Element).closest?.(".toast .btn") && capture();
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [capture]);

  const set = (k: keyof LeadFilters, v: string) => setQuery((q) => ({ ...q, [k]: v || undefined }));
  const clear = () => {
    setQuery((q) => ({ ...q, ...EMPTY }));
    search.current?.focus();
  };
  const n = activeFilters(query);

  const sortBy = (key: LeadFilters["sort"]) => setQuery((q) => ({ ...q, sort: key, dir: q.sort === key && q.dir === "asc" ? "desc" : "asc" }));

  const switchView = (v: View) => {
    if (v === view) return;
    withViewTransition(() =>
      flushSync(() => {
        setView(v);
        setSelected(new Set());
      }),
    );
    window.history.replaceState(null, "", `/leads${toQuery(query, v)}`);
  };

  /** Shows the change at once, runs it on the server, then settles on what the server says. */
  const run = (p: Patch, call: () => Promise<ActionResult>, text: (res: ActionResult & { ok: true }) => string | null, focus?: string) => {
    const root = flip.ref.current;
    if (p.gone) p.ids.forEach((id) => root?.querySelectorAll<HTMLElement>(`[data-flip="${id}"]`).forEach(ghostOut));
    flip.capture();
    startTransition(async () => {
      patch(p);
      if (focus) requestAnimationFrame(() => root?.querySelector<HTMLElement>(`[data-flip="${focus}"] select`)?.focus());
      const res = await call();
      flip.capture();
      if (!res.ok) return toast(res.error.message);
      const t = text(res);
      if (t) toast(t, res.undoId);
    });
  };

  // A lead that no longer matches the applied filters leaves the view.
  const leavesOnMove = (stage: Stage) => !!filters.stage && filters.stage !== stage;

  const move = (id: string, stage: Stage, focus = false) => {
    const lead = shown.find((r) => r.id === id);
    if (!lead || lead.stage === stage) return;
    run({ ids: [id], stage, gone: leavesOnMove(stage) }, () => moveStageAction(id, stage), () => `${lead.name} moved to ${STAGE_LABEL[stage]}`, focus ? id : undefined);
  };

  const bulkMove = () => {
    const ids = [...selected];
    const stage = bulkStage;
    setSelected(new Set());
    const toMove = ids.filter((id) => shown.find((r) => r.id === id)?.stage !== stage);
    if (!toMove.length) return;
    run({ ids: toMove, stage, gone: leavesOnMove(stage) }, () => bulkMoveAction(ids, stage), (res) => {
      const moved = (res.data as { moved: number }).moved;
      if (!moved) return null;
      const one = moved === 1 && toMove.length === 1 ? shown.find((r) => r.id === toMove[0]) : undefined;
      return one ? `${one.name} moved to ${STAGE_LABEL[stage]}` : `${moved} leads moved to ${STAGE_LABEL[stage]}`;
    });
  };

  const visitDone = (lead: LeadRow) =>
    run(
      { ids: [lead.id], visited: true, gone: !!filters.temperature && filters.temperature !== "hot" },
      () => markVisitDoneAction(lead.id),
      () => `${lead.name}: visit done, now hot`,
    );

  const remove = (lead: LeadRow) => {
    setSelected((s) => (s.has(lead.id) ? new Set([...s].filter((x) => x !== lead.id)) : s));
    run({ ids: [lead.id], gone: true }, () => deleteLeadAction(lead.id), () => `${lead.name} deleted`);
  };
  // Owners and managers may delete, the same people who may assign.
  const menu = (l: LeadRow) => <LeadMenu id={l.id} name={l.name} canDelete={canAssign} onDelete={() => remove(l)} />;

  const toggle = (id: string, on: boolean) =>
    setSelected((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const allOn = shown.length > 0 && shown.every((r) => selected.has(r.id));
  const someOn = !allOn && shown.some((r) => selected.has(r.id));
  const all = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (all.current) all.current.indeterminate = someOn;
  }, [someOn, view]);
  const selectAll = (on: boolean) =>
    setSelected((s) => {
      const next = new Set(s);
      shown.forEach((r) => (on ? next.add(r.id) : next.delete(r.id)));
      return next;
    });

  const added = (name: string, undoId?: string) => {
    toast(`${name} added to New`, undoId);
    if (activeFilters(filters)) clear();
  };

  const bulking = selected.size > 0;

  return (
    <div className={styles.page}>
      <div className={styles.titlebar}>
        <div>
          <h1 className="h1">Leads</h1>
          <p className={styles.sub}>{props.agencyName}</p>
        </div>
        <div className="seg" role="group" aria-label="View">
          {(["list", "board"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => switchView(v)}>
              {v === "list" ? "List" : "Board"}
            </button>
          ))}
        </div>
      </div>

      <form className={`${styles.filters} ${open ? styles.open : ""}`} role="search" aria-label="Filter leads" onSubmit={(e) => e.preventDefault()}>
        <label className={`${styles.field} ${styles.search}`}>
          Search
          <input ref={search} type="search" placeholder="Name or phone" autoComplete="off" value={query.q ?? ""} onChange={(e) => set("q", e.target.value)} />
        </label>
        <button type="button" className={`btn ${styles.filterToggle}`} aria-expanded={open} aria-controls="moreFilters" onClick={() => setOpen(!open)}>
          {n ? `Filters (${n})` : "Filters"}
        </button>
        <div className={styles.more} id="moreFilters">
          <label className={styles.field}>
            Stage
            <select value={query.stage ?? ""} onChange={(e) => set("stage", e.target.value)}>
              <option value="">All stages</option>
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {STAGE_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            Project
            <select value={query.projectId ?? ""} onChange={(e) => set("projectId", e.target.value)}>
              <option value="">All projects</option>
              {props.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            Source
            <select value={query.source ?? ""} onChange={(e) => set("source", e.target.value)}>
              <option value="">All sources</option>
              {SOURCES.map((s) => (
                <option key={s} value={s}>
                  {SOURCE_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            Qualification
            <select value={query.qualified ?? ""} onChange={(e) => set("qualified", e.target.value)}>
              <option value="">Any</option>
              <option value="1">Qualified</option>
              <option value="0">Non-qualified</option>
            </select>
          </label>
          <div className={`${styles.field} ${styles.temps}`}>
            <span id="tempLabel">Temperature</span>
            <div className="seg" role="group" aria-labelledby="tempLabel">
              {(["", ...TEMPERATURES] as const).map((t) => (
                <button key={t || "any"} type="button" aria-pressed={(query.temperature ?? "") === t} onClick={() => set("temperature", t)}>
                  {t ? (
                    <>
                      <FlagIcon temperature={t} />
                      {TEMPERATURE_LABEL[t]}
                    </>
                  ) : (
                    "Any"
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </form>

      <div className={styles.status} aria-live="polite">
        <span>
          {shown.length === total ? (
            <>
              <b>{total}</b> leads
            </>
          ) : (
            <>
              Showing <b>{shown.length}</b> of {total} leads
            </>
          )}
        </span>
        {n > 0 && (
          <button type="button" className="btn quiet" onClick={clear}>
            Clear filters
          </button>
        )}
      </div>

      <div ref={flip.ref}>
        {view === "list" ? (
          <section className={styles.listPanel} aria-label="Lead list">
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.cSel}>
                    <label className={styles.check}>
                      <input ref={all} type="checkbox" checked={allOn} onChange={(e) => selectAll(e.target.checked)} />
                      <span className="sr-only">Select all shown leads</span>
                    </label>
                  </th>
                  <SortTh label="Lead" k="name" query={query} onSort={sortBy} />
                  <th>Project</th>
                  <SortTh label="Stage" k="stage" query={query} onSort={sortBy} />
                  <th>Source</th>
                  {canAssign && <th>Agent</th>}
                  <SortTh label="Last activity" k="recent" query={query} onSort={sortBy} />
                  <th className={styles.cAct}>
                    <span className="sr-only">Message and actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((l) => (
                  <tr key={l.id} data-flip={l.id} className={selected.has(l.id) ? styles.sel : undefined}>
                    <td className={styles.cSel}>
                      <label className={styles.check}>
                        <input type="checkbox" checked={selected.has(l.id)} onChange={(e) => toggle(l.id, e.target.checked)} />
                        <span className="sr-only">Select {l.name}</span>
                      </label>
                    </td>
                    <td className={styles.cLead}>
                      <div className={styles.name}>
                        <Link className="lname" href={`/leads/${l.id}`}>
                          <strong>{l.name}</strong>
                        </Link>
                        <TempMark temperature={l.temperature} />
                      </div>
                      <div className="meta">{l.phone}</div>
                    </td>
                    <td className={styles.cProj}>
                      <div className="meta">
                        <ProjectTag name={l.projectName} />
                        <Qual lead={l} />
                      </div>
                    </td>
                    <td className={styles.cStage}>
                      <span className={styles.stage}>
                        <i />
                        {STAGE_LABEL[l.stage]}
                      </span>
                    </td>
                    <td className={styles.cSrc}>{SOURCE_LABEL[l.source]}</td>
                    {canAssign && (
                      <td className={styles.cAgent} data-label="Agent">
                        {l.agentName}
                      </td>
                    )}
                    <td className={styles.cLast}>{timeAgo(l.lastActivityAt, now)}</td>
                    <td className={styles.cAct}>
                      <div className={styles.acts}>
                        <WhatsAppButton lead={l} />
                        {menu(l)}
                      </div>
                    </td>
                  </tr>
                ))}
                {!shown.length && (
                  <tr className={styles.emptyRow}>
                    <td colSpan={canAssign ? 8 : 7} className={styles.empty}>
                      No leads match these filters
                      <br />
                      <button type="button" className="btn" onClick={clear}>
                        Clear filters
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>
        ) : (
          <section className={styles.board} aria-label="Lead board">
            {STAGES.map((stage) => {
              const cards = shown.filter((l) => l.stage === stage).sort((a, b) => +b.lastActivityAt - +a.lastActivityAt);
              return (
                <div key={stage} className={styles.col}>
                  <div className={styles.colHead}>
                    <div>
                      <h2 id={`col-${stage}`}>{STAGE_LABEL[stage]}</h2>
                      <Count n={cards.length} />
                    </div>
                    <i />
                  </div>
                  <div
                    className={`${styles.drop} ${over === stage ? styles.over : ""}`}
                    role="list"
                    aria-labelledby={`col-${stage}`}
                    onDragOver={(e) => {
                      if (!dragId) return;
                      e.preventDefault();
                      setOver(stage);
                    }}
                    onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setOver(null);
                      if (dragId) move(dragId, stage);
                    }}
                  >
                    {cards.map((l) => (
                      <article
                        key={l.id}
                        data-flip={l.id}
                        className={`${styles.card} ${dragId === l.id ? styles.dragging : ""}`}
                        role="listitem"
                        draggable
                        aria-label={`${l.name}, ${l.temperature}, ${l.projectName}`}
                        onDragStart={(e) => {
                          setDragId(l.id);
                          e.dataTransfer.effectAllowed = "move";
                          e.dataTransfer.setData("text/plain", l.id);
                        }}
                        onDragEnd={() => {
                          setDragId(null);
                          setOver(null);
                        }}
                      >
                        <div className={styles.name}>
                          <Link className="lname" href={`/leads/${l.id}`}>
                            <strong>{l.name}</strong>
                          </Link>
                          <TempMark temperature={l.temperature} />
                        </div>
                        <div className={styles.phone}>{l.phone}</div>
                        <div className="meta">
                          <ProjectTag name={l.projectName} />
                          <Qual lead={l} />
                        </div>
                        <div className={styles.foot}>
                          <WhatsAppButton lead={l} />
                          <select value="" aria-label={`Move ${l.name} to stage`} onChange={(e) => move(l.id, e.target.value as Stage, true)}>
                            <option value="" disabled>
                              Move
                            </option>
                            {STAGES.filter((s) => s !== stage).map((s) => (
                              <option key={s} value={s}>
                                {STAGE_LABEL[s]}
                              </option>
                            ))}
                          </select>
                          {menu(l)}
                          {stage === "visit_scheduled" && !l.visited && (
                            <button type="button" className={`btn ${styles.visit}`} onClick={() => visitDone(l)}>
                              Mark visit done
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                    {!cards.length && <p className={styles.none}>No leads here. Drag one in.</p>}
                  </div>
                </div>
              );
            })}
          </section>
        )}
      </div>

      <AddLead projects={props.projects} agents={props.agents} canAssign={canAssign} away={bulking} onAdded={added} />

      <div className={styles.bulk} data-hidden={!bulking} role="region" aria-label="Bulk actions" inert={!bulking}>
        <b>{selected.size || ""} selected</b>
        <label className="sr-only" htmlFor="bulkStage">
          Move selected leads to stage
        </label>
        <select id="bulkStage" value={bulkStage} onChange={(e) => setBulkStage(e.target.value as Stage)}>
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {STAGE_LABEL[s]}
            </option>
          ))}
        </select>
        <button type="button" className="btn primary" onClick={bulkMove}>
          Move
        </button>
        <button type="button" className="btn" onClick={() => setSelected(new Set())}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function Qual({ lead }: { lead: Pick<LeadRow, "qualified" | "visited"> }) {
  return (
    <>
      <span>{lead.qualified ? "Qualified" : "Non-qualified"}</span>
      {lead.visited && <span>Visit done</span>}
    </>
  );
}

function Count({ n }: { n: number }) {
  return <b>{useCountRoll(n)}</b>;
}

function SortTh({ label, k, query, onSort }: { label: string; k: LeadFilters["sort"]; query: LeadFilters; onSort: (k: LeadFilters["sort"]) => void }) {
  // "Most recent first" is the natural reading of Last activity, so its asc reads as descending.
  const sort = query.sort === k ? ((query.dir === "asc") !== (k === "recent") ? "ascending" : "descending") : undefined;
  return (
    <th aria-sort={sort}>
      <button type="button" className={styles.sortBtn} onClick={() => onSort(k)}>
        {label} <SortIcon />
      </button>
    </th>
  );
}
