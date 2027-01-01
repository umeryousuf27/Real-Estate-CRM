import { BrandFlag } from "@/components/flagline/icons";
import { ToastProvider } from "@/components/flagline/toast";
import { signOutAction } from "@/features/auth/actions";
import { MoreMenu, SideNav } from "./nav";
import styles from "./shell.module.css";
import { AccountMenu, CollapseToggle } from "./topbar";

export interface ShellViewer {
  userName: string;
  role: string;
  agencyName: string;
  overdue: number;
}

const ROLE = { owner: "Owner", manager: "Manager", agent: "Agent" } as Record<string, string>;

/**
 * Every signed-in page: a left sidebar (icon rail on tablets or when collapsed) that leads to each section,
 * a top bar with the collapse toggle and account menu, and a bottom bar on phones.
 */
export function AppShell({ viewer, collapsed, children }: { viewer: ShellViewer; collapsed?: boolean; children: React.ReactNode }) {
  const canAdmin = viewer.role !== "agent";
  return (
    <ToastProvider>
      <div className={styles.shell} data-shell data-collapsed={collapsed ? "true" : "false"}>
        <aside className={styles.sidebar} aria-label="Sidebar">
          <div className={styles.sidebarHead}>
            <a href="/dashboard" className={styles.brand} aria-label="Provia, go to dashboard">
              <BrandFlag />
              <span className={styles.word}>PROVIA</span>
            </a>
            <CollapseToggle />
          </div>
          <p className={styles.agency}>{viewer.agencyName}</p>
          <SideNav overdue={viewer.overdue} canAdmin={canAdmin} />
        </aside>

        <header className={styles.topbar}>
          <a href="/dashboard" className={`${styles.brand} ${styles.topBrand}`} aria-label="Provia, go to dashboard">
            <BrandFlag />
            <span className={styles.word}>PROVIA</span>
          </a>
          <span className={styles.spacer} />
          <AccountMenu userName={viewer.userName} role={ROLE[viewer.role] ?? viewer.role} signOut={signOutAction} />
        </header>

        <main className={styles.main} id="main">
          <div className={styles.content}>{children}</div>
        </main>

        <MoreMenu overdue={viewer.overdue} canAdmin={canAdmin} />
      </div>
    </ToastProvider>
  );
}
