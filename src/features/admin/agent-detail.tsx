"use client";
import Link from "next/link";
import { useState } from "react";
import { TempMark } from "@/components/flagline/lead";
import { Tabs } from "@/components/flagline/tabs";
import { fmtTime, timeAgo } from "@/server/domain/time";
import type { AgentDetail } from "@/server/queries/admin";
import styles from "./admin.module.css";

const ROLE: Record<string, string> = { owner: "Owner", manager: "Manager", agent: "Agent" };
const KIND: Record<string, string> = {
  created: "Created", stage: "Stage", visit_done: "Visit done", follow_up_done: "Follow-up done", follow_up_booked: "Follow-up booked",
  meeting_booked: "Meeting booked", meeting_done: "Meeting done", meeting_cancelled: "Meeting cancelled", temperature: "Temperature", note: "Note", updated: "Updated",
};

const duration = (ms: number | null) => {
  if (ms == null) return "—";
  const h = ms / 3.6e6;
  if (h < 1) return `${Math.round(ms / 6e4)}m`;
  if (h < 24) return `${Math.round(h * 10) / 10}h`;
  return `${Math.round((h / 24) * 10) / 10}d`;
};

type Tab = "pipeline" | "activity" | "followups" | "meetings";

export function AgentDetailView({ d, now }: { d: AgentDetail; now: Date }) {
  const [tab, setTab] = useState<Tab>("pipeline");

  return (
    <div className={styles.page}>
      <div className={styles.detailHead}>
        <Link href="/admin" className="btn small quiet">
          ← Team
        </Link>
        <div>
          <h1 className="h1">{d.user.name}</h1>
          <p className={styles.sub}>
            {ROLE[d.user.role] ?? d.user.role} · {d.user.email} · {d.user.phone}
          </p>
        </div>
      </div>

      <div className={styles.cards}>
        <Stat label="Leads assigned" value={d.stats.leadsTotal} sub={`${d.stats.leadsMonth} this month`} />
        <Stat label="Follow-ups done" value={d.stats.followupsWeek} sub={`${d.stats.followupsMonth} this month`} />
        <Stat label="Meetings held" value={d.stats.meetingsWeek} sub={`${d.stats.meetingsMonth} this month`} />
        <Stat label="Deals closed" value={d.stats.closedMonth} sub={`${d.stats.closedAll} all time`} />
        <Stat label="Avg response" value={duration(d.stats.avgResponseMs)} sub="to first contact" />
      </div>

      <div className={styles.tabsWrap}>
        <Tabs<Tab>
          label="Agent detail"
          panelId="agent-panel"
          value={tab}
          onChange={setTab}
          items={[
            { key: "pipeline", label: "Lead pipeline", short: "Pipeline" },
            { key: "activity", label: "Activity log", short: "Activity" },
            { key: "followups", label: "Follow-up performance", short: "Follow-ups" },
            { key: "meetings", label: "Meetings" },
          ]}
        />
      </div>

      <section id="agent-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === "pipeline" && <Pipeline d={d} now={now} />}
        {tab === "activity" && <ActivityLog d={d} now={now} />}
        {tab === "followups" && <FollowupPerf d={d} />}
        {tab === "meetings" && <Meetings d={d} />}
      </section>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <div className={styles.card}>
      <span className={`numeral ${styles.big}`}>{value}</span>
      <span className={styles.cardLabel}>{label}</span>
      {sub && <span className={styles.cardSub}>{sub}</span>}
    </div>
  );
}

function Pipeline({ d, now }: { d: AgentDetail; now: Date }) {
  if (!d.pipeline.length) return <p className="empty">No leads assigned.</p>;
  return (
    <div className={styles.stack}>
      {d.pipeline.map((g) => (
        <div key={g.stage} className="panel">
          <div className="panel-head">
            <h2 className="h2">{g.label}</h2>
            <p>{g.leads.length}</p>
          </div>
          <ul className={styles.rows}>
            {g.leads.map((l) => (
              <li key={l.id} className={styles.leadRow}>
                <div className={styles.leadName}>
                  <Link className="lname" href={`/leads/${l.id}`}>
                    <strong>{l.name}</strong>
                  </Link>
                  <TempMark temperature={l.temperature} />
                  {l.stale && <span className={styles.stale}>Stale</span>}
                </div>
                <div className="meta">
                  <span className="tag">{l.project}</span>
                  <span>{l.phone}</span>
                  <span>
                    {l.daysInStage} {l.daysInStage === 1 ? "day" : "days"} in stage
                  </span>
                  <span>Last: {timeAgo(l.lastActivityAt, now)}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function ActivityLog({ d, now }: { d: AgentDetail; now: Date }) {
  const [kind, setKind] = useState("all");
  const kinds = [...new Set(d.activity.map((a) => a.kind))];
  const rows = d.activity.filter((a) => kind === "all" || a.kind === kind);
  return (
    <div className="panel">
      <div className="panel-head">
        <h2 className="h2">Activity</h2>
        <label className={styles.filter}>
          Type
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="all">All</option>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {KIND[k] ?? k}
              </option>
            ))}
          </select>
        </label>
      </div>
      {rows.length === 0 ? (
        <p className="empty">No activity.</p>
      ) : (
        <ul className={styles.rows}>
          {rows.map((a) => (
            <li key={a.id} className={styles.actRow}>
              <span className={styles.actKind}>{KIND[a.kind] ?? a.kind}</span>
              <div>
                <div>{a.text}</div>
                <div className="meta">
                  <Link className="lname" href={`/leads/${a.leadId}`}>
                    {a.leadName}
                  </Link>
                  <span>
                    {timeAgo(a.at, now)} · {fmtTime(a.at)}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FollowupPerf({ d }: { d: AgentDetail }) {
  const f = d.followups;
  const max = Math.max(1, ...f.weekly.map((w) => w.completed));
  return (
    <div className={styles.stack}>
      <div className={styles.cards}>
        <Stat label="Completed" value={f.completed} />
        <Stat label="Overdue" value={f.overdue} />
        <Stat label="Upcoming" value={f.upcoming} />
        <Stat label="On-time rate" value={f.onTimeRate == null ? "—" : `${f.onTimeRate}%`} />
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2 className="h2">Completed per week</h2>
        </div>
        <div className={styles.bars} role="img" aria-label={`Follow-ups completed per week: ${f.weekly.map((w) => `${w.label} ${w.completed}`).join(", ")}`}>
          {f.weekly.map((w) => (
            <div key={w.label} className={styles.barCol}>
              <span className={styles.barVal}>{w.completed}</span>
              <span className={styles.bar} style={{ height: `${(w.completed / max) * 100}%` }} />
              <span className={styles.barLabel}>{w.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2 className="h2">Currently overdue</h2>
          <p>{f.overdueList.length}</p>
        </div>
        {f.overdueList.length === 0 ? (
          <p className="empty">Nothing overdue — nice.</p>
        ) : (
          <ul className={styles.rows}>
            {f.overdueList.map((o) => (
              <li key={o.id} className={styles.leadRow}>
                <strong>{o.leadName}</strong>
                <span className={styles.stale}>
                  {o.daysOverdue} {o.daysOverdue === 1 ? "day" : "days"} overdue
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Meetings({ d }: { d: AgentDetail }) {
  const m = d.meetings;
  return (
    <div className={styles.stack}>
      <div className={styles.cards}>
        <Stat label="Completed" value={m.completed} />
        <Stat label="Cancelled" value={m.cancelled} />
        <Stat label="Scheduled" value={m.scheduled} />
      </div>
      <div className="panel">
        <div className="panel-head">
          <h2 className="h2">All meetings</h2>
          <p>{m.list.length}</p>
        </div>
        {m.list.length === 0 ? (
          <p className="empty">No meetings.</p>
        ) : (
          <ul className={styles.rows}>
            {m.list.map((x) => (
              <li key={x.id} className={styles.leadRow}>
                <div className={styles.leadName}>
                  <strong>{x.leadName}</strong>
                  <span className={`${styles.status} ${styles[x.status]}`}>{x.status}</span>
                </div>
                <div className="meta">
                  <span className="tag">{x.project}</span>
                  <span>{x.place}</span>
                  <span>{new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(x.at)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
