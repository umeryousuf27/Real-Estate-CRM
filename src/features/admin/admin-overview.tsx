"use client";
import Link from "next/link";
import { useState } from "react";
import { SortIcon } from "@/components/flagline/icons";
import { timeAgo } from "@/server/domain/time";
import type { AdminOverview as Data, AgentRow } from "@/server/queries/admin";
import styles from "./admin.module.css";

const ROLE: Record<string, string> = { owner: "Owner", manager: "Manager", agent: "Agent" };

type Key = "name" | "assigned" | "active" | "followupsWeek" | "meetingsWeek" | "closedWon" | "conversion" | "lastActiveAt";
const NUM: Key[] = ["assigned", "active", "followupsWeek", "meetingsWeek", "closedWon", "conversion", "lastActiveAt"];

export function AdminOverview({ data, agencyName, now }: { data: Data; agencyName: string; now: Date }) {
  const [sort, setSort] = useState<Key>("assigned");
  const [dir, setDir] = useState<"asc" | "desc">("desc");

  const rows = [...data.agents].sort((a, b) => {
    const s = dir === "asc" ? 1 : -1;
    if (sort === "name") return a.name.localeCompare(b.name) * s;
    if (sort === "lastActiveAt") return ((a.lastActiveAt ? +a.lastActiveAt : 0) - (b.lastActiveAt ? +b.lastActiveAt : 0)) * s;
    return ((a[sort] as number) - (b[sort] as number)) * s;
  });

  const onSort = (k: Key) => {
    if (k === sort) setDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSort(k);
      setDir(k === "name" ? "asc" : "desc");
    }
  };

  const cards: { label: string; value: string }[] = [
    { label: "Team members", value: String(data.summary.members) },
    { label: "Leads in pipeline", value: String(data.summary.pipelineLeads) },
    { label: "Follow-ups this week", value: String(data.summary.followupsThisWeek) },
    { label: "Meetings this week", value: String(data.summary.meetingsThisWeek) },
    { label: "Conversion this month", value: `${data.summary.conversionRate}%` },
  ];

  return (
    <div className={styles.page}>
      <div>
        <h1 className="h1">Team</h1>
        <p className={styles.sub}>{agencyName} · admin overview</p>
      </div>

      <div className={styles.cards}>
        {cards.map((c) => (
          <div key={c.label} className={styles.card}>
            <span className={`numeral ${styles.big}`}>{c.value}</span>
            <span className={styles.cardLabel}>{c.label}</span>
          </div>
        ))}
      </div>

      <section className="panel" aria-label="Team performance">
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <Th k="name" label="Agent" sort={sort} dir={dir} onSort={onSort} />
                <th>Role</th>
                <Th k="assigned" label="Assigned" sort={sort} dir={dir} onSort={onSort} num />
                <Th k="active" label="Active" sort={sort} dir={dir} onSort={onSort} num />
                <Th k="followupsWeek" label="Follow-ups (wk)" sort={sort} dir={dir} onSort={onSort} num />
                <Th k="meetingsWeek" label="Meetings (wk)" sort={sort} dir={dir} onSort={onSort} num />
                <Th k="closedWon" label="Closed" sort={sort} dir={dir} onSort={onSort} num />
                <Th k="conversion" label="Conversion" sort={sort} dir={dir} onSort={onSort} num />
                <Th k="lastActiveAt" label="Last active" sort={sort} dir={dir} onSort={onSort} num />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <Row key={r.id} r={r} now={now} />
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Th({ k, label, sort, dir, onSort, num }: { k: Key; label: string; sort: Key; dir: "asc" | "desc"; onSort: (k: Key) => void; num?: boolean }) {
  return (
    <th aria-sort={sort === k ? (dir === "asc" ? "ascending" : "descending") : undefined} className={num ? styles.num : undefined}>
      <button type="button" className={styles.sortBtn} onClick={() => onSort(k)}>
        {label} <SortIcon />
      </button>
    </th>
  );
}

function Row({ r, now }: { r: AgentRow; now: Date }) {
  return (
    <tr>
      <td>
        <Link className="lname" href={`/admin/team/${r.id}`}>
          <strong>{r.name}</strong>
        </Link>
      </td>
      <td className={styles.muted}>{ROLE[r.role] ?? r.role}</td>
      <td className={styles.num}>{r.assigned}</td>
      <td className={styles.num}>{r.active}</td>
      <td className={styles.num}>{r.followupsWeek}</td>
      <td className={styles.num}>{r.meetingsWeek}</td>
      <td className={styles.num}>{r.closedWon}</td>
      <td className={styles.num}>{r.conversion}%</td>
      <td className={`${styles.num} ${styles.muted}`}>{r.lastActiveAt ? timeAgo(r.lastActiveAt, now) : "—"}</td>
    </tr>
  );
}
