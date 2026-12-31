"use client";
import { useRef, type CSSProperties } from "react";
import { PanelIcon } from "@/components/flagline/icons";
import { ThemeToggle } from "@/components/flagline/theme-toggle";
import styles from "./shell.module.css";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

/** Collapses or expands the sidebar; the choice is a cookie so the next page renders at the right width. */
export function CollapseToggle() {
  const toggle = () => {
    const el = document.querySelector<HTMLElement>("[data-shell]");
    if (!el) return;
    const collapsed = el.dataset.collapsed === "true";
    el.dataset.collapsed = collapsed ? "false" : "true";
    document.cookie = `nav=${collapsed ? "expanded" : "collapsed"}; path=/; max-age=31536000; samesite=lax`;
  };
  return (
    <button type="button" className={styles.collapseBtn} onClick={toggle} aria-label="Collapse or expand sidebar">
      <PanelIcon size={20} />
    </button>
  );
}

/** Top-right account menu: avatar + name, opening a popover with the theme switch and sign out. */
export function AccountMenu({ userName, role, signOut }: { userName: string; role: string; signOut: () => Promise<void> }) {
  const pop = useRef<HTMLDivElement>(null);
  const anchor = "--account-anchor";
  return (
    <>
      <button type="button" className={styles.account} popoverTarget="account-menu" aria-label="Account" style={{ anchorName: anchor } as CSSProperties}>
        <span className={styles.avatar} aria-hidden>
          {initials(userName)}
        </span>
        <span className={styles.accountName}>{userName}</span>
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden className={styles.chevron}>
          <path d="M4 6l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div ref={pop} id="account-menu" popover="auto" className={styles.accountMenu} style={{ positionAnchor: anchor } as CSSProperties}>
        <div className={styles.accountHead}>
          <strong>{userName}</strong>
          <span>{role}</span>
        </div>
        <ThemeToggle className={`btn ${styles.menuBtn}`} />
        <form action={signOut}>
          <button type="submit" className={`btn ${styles.menuBtn}`}>
            Sign out
          </button>
        </form>
      </div>
    </>
  );
}
