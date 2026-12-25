"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { CalendarIcon, ClockIcon, MoreIcon, PeopleIcon, TapeIcon } from "@/components/flagline/icons";
import { ThemeToggle } from "@/components/flagline/theme-toggle";
import styles from "./shell.module.css";

export const NAV = [
  { href: "/dashboard", label: "Dashboard", Icon: TapeIcon },
  { href: "/leads", label: "Leads", Icon: PeopleIcon },
  { href: "/follow-ups", label: "Follow-ups", Icon: ClockIcon },
  { href: "/meetings", label: "Meetings", Icon: CalendarIcon },
] as const;

const isCurrent = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

export function SideNav({ overdue }: { overdue: number }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className={styles.nav}>
      {NAV.map(({ href, label, Icon }) => {
        const current = isCurrent(path, href);
        return (
          <Link key={href} href={href} className={styles.item} aria-current={current ? "page" : undefined} aria-label={href === "/follow-ups" && overdue ? `${label}, ${overdue} overdue` : label}>
            <Icon size={18} className={styles.icon} />
            <span className={styles.label}>{label}</span>
            {href === "/follow-ups" && overdue > 0 && (
              <span className={styles.badge} aria-hidden>
                <ClockIcon size={12} />
                {overdue}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/** Phone bottom bar: the four sections plus More (theme, account, sign out) in a sheet. */
export function MoreMenu({ overdue, userName, role, agencyName, signOut }: { overdue: number; userName: string; role: string; agencyName: string; signOut: () => Promise<void> }) {
  const path = usePathname();
  const sheet = useRef<HTMLDialogElement>(null);
  return (
    <>
      <nav aria-label="Main" className={styles.bottom}>
        {NAV.map(({ href, label, Icon }) => (
          <Link key={href} href={href} className={styles.bItem} aria-current={isCurrent(path, href) ? "page" : undefined} aria-label={href === "/follow-ups" && overdue ? `${label}, ${overdue} overdue` : undefined}>
            <span className={styles.bIcon}>
              <Icon size={18} />
              {href === "/follow-ups" && overdue > 0 && <span className={styles.bBadge}>{overdue}</span>}
            </span>
            {label}
          </Link>
        ))}
        <button type="button" className={styles.bItem} onClick={() => sheet.current?.showModal()} aria-haspopup="dialog">
          <span className={styles.bIcon}>
            <MoreIcon size={18} />
          </span>
          More
        </button>
      </nav>
      <dialog ref={sheet} className="dlg sheet" aria-labelledby="more-title" onClick={(e) => e.target === sheet.current && sheet.current?.close()}>
        <h2 id="more-title" className="h2">
          {agencyName}
        </h2>
        <p className="muted" style={{ marginTop: 4 }}>
          {userName} · {role}
        </p>
        <div className={styles.sheetBtns}>
          <ThemeToggle className="btn" />
          <form action={signOut}>
            <button type="submit" className="btn" style={{ width: "100%" }}>
              Sign out
            </button>
          </form>
          <button type="button" className="btn quiet" onClick={() => sheet.current?.close()}>
            Close
          </button>
        </div>
      </dialog>
    </>
  );
}
