"use client";
import Link from "next/link";
import { useRef, type CSSProperties } from "react";
import styles from "./lead-menu.module.css";

/** The ⋯ menu on a lead row or card: Details, Edit, and Delete for owners and managers. */
export function LeadMenu({ id, name, canDelete, onDelete }: { id: string; name: string; canDelete: boolean; onDelete: () => void }) {
  const pop = useRef<HTMLDivElement>(null);
  const popId = `lead-menu-${id}`;
  const anchor = `--lead-menu-${id}`;
  return (
    <>
      <button
        type="button"
        className={`btn icon quiet ${styles.trigger}`}
        popoverTarget={popId}
        aria-label={`Actions for ${name}`}
        style={{ anchorName: anchor } as CSSProperties}
      >
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden fill="currentColor">
          <circle cx="4" cy="9" r="1.6" />
          <circle cx="9" cy="9" r="1.6" />
          <circle cx="14" cy="9" r="1.6" />
        </svg>
      </button>
      <div ref={pop} id={popId} popover="auto" className={styles.menu} style={{ positionAnchor: anchor } as CSSProperties}>
        <Link href={`/leads/${id}`} className={styles.item}>
          Details
        </Link>
        <Link href={`/leads/${id}/edit`} className={styles.item}>
          Edit
        </Link>
        {canDelete && (
          <button
            type="button"
            className={`${styles.item} ${styles.danger}`}
            onClick={() => {
              pop.current?.hidePopover();
              onDelete();
            }}
          >
            Delete
          </button>
        )}
      </div>
    </>
  );
}
