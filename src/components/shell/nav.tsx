"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { BuildingIcon, CalendarIcon, ChartIcon, ClockIcon, MoreIcon, PeopleIcon, SettingsIcon, TapeIcon } from "@/components/flagline/icons";
import styles from "./shell.module.css";

export const NAV = [
  { href: "/dashboard", label: "Dashboard", Icon: TapeIcon },
  { href: "/leads", label: "Leads", Icon: PeopleIcon },
  { href: "/follow-ups", label: "Follow-ups", Icon: ClockIcon },
  { href: "/meetings", label: "Meetings", Icon: CalendarIcon },
  { href: "/projects", label: "Projects", Icon: BuildingIcon },
  { href: "/settings", label: "Settings", Icon: SettingsIcon },
] as const;

// Admin is shown only to owners and managers (appended after the standard sections).
const ADMIN = { href: "/admin", label: "Admin", Icon: ChartIcon } as const;
type NavItem = { href: string; label: string; Icon: typeof TapeIcon };
const sideItems = (canAdmin: boolean): NavItem[] => (canAdmin ? [...NAV, ADMIN] : [...NAV]);

// The phone bottom bar fits four sections plus More; anything past the fourth lives in the More sheet.
const BOTTOM = NAV.slice(0, 4);
const extraItems = (canAdmin: boolean): NavItem[] => (canAdmin ? [...NAV.slice(4), ADMIN] : [...NAV.slice(4)]);

const isCurrent = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

export function SideNav({ overdue, canAdmin = false }: { overdue: number; canAdmin?: boolean }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className={styles.nav}>
      {sideItems(canAdmin).map(({ href, label, Icon }) => {
        const current = isCurrent(path, href);
        return (
          <Link key={href} href={href} className={styles.item} aria-current={current ? "page" : undefined} aria-label={href === "/follow-ups" && overdue ? `${label}, ${overdue} overdue` : undefined}>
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

/** Phone bottom bar: the four main sections plus More (the remaining sections) in a sheet. */
export function MoreMenu({ overdue, canAdmin = false }: { overdue: number; canAdmin?: boolean }) {
  const path = usePathname();
  const sheet = useRef<HTMLDialogElement>(null);
  const extra = extraItems(canAdmin);
  return (
    <>
      <nav aria-label="Main" className={styles.bottom}>
        {BOTTOM.map(({ href, label, Icon }) => (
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
          More
        </h2>
        <div className={styles.sheetBtns}>
          {extra.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className="btn" style={{ width: "100%", justifyContent: "flex-start" }} aria-current={isCurrent(path, href) ? "page" : undefined} onClick={() => sheet.current?.close()}>
              <Icon size={18} />
              {label}
            </Link>
          ))}
          <button type="button" className="btn quiet" onClick={() => sheet.current?.close()}>
            Close
          </button>
        </div>
      </dialog>
    </>
  );
}
