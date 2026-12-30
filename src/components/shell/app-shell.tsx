import { BrandFlag } from "@/components/flagline/icons";
import { ThemeToggle } from "@/components/flagline/theme-toggle";
import { ToastProvider } from "@/components/flagline/toast";
import { signOutAction } from "@/features/auth/actions";
import { MoreMenu, SideNav } from "./nav";
import styles from "./shell.module.css";

export interface ShellViewer {
  userName: string;
  role: string;
  agencyName: string;
  overdue: number;
}

const ROLE = { owner: "Owner", manager: "Manager", agent: "Agent" } as Record<string, string>;

/**
 * Every signed-in page: a left sidebar on desktop (icon rail on tablets) that leads to each section,
 * and a bottom bar on phones. Pages render their own title and actions inside <main>.
 */
export function AppShell({ viewer, children }: { viewer: ShellViewer; children: React.ReactNode }) {
  return (
    <ToastProvider>
      <div className={styles.shell}>
        <aside className={styles.sidebar} aria-label="Sidebar">
          <a href="/dashboard" className={styles.brand} aria-label="Provia, go to dashboard">
            <BrandFlag />
            <span className={styles.word}>PROVIA</span>
          </a>
          <p className={styles.agency}>{viewer.agencyName}</p>
          <SideNav overdue={viewer.overdue} />
          <div className={styles.foot}>
            <p className={styles.user}>
              <strong>{viewer.userName}</strong>
              <span>{ROLE[viewer.role] ?? viewer.role}</span>
            </p>
            <div className={styles.footBtns}>
              <ThemeToggle className={`btn small ${styles.footBtn}`} />
              <form action={signOutAction}>
                <button type="submit" className={`btn small quiet ${styles.footBtn}`}>
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </aside>

        <header className={styles.topbar}>
          <a href="/dashboard" className={styles.brand} aria-label="Provia, go to dashboard">
            <BrandFlag />
            <span className={styles.word}>PROVIA</span>
          </a>
          <ThemeToggle className="btn small" />
        </header>

        <main className={styles.main} id="main">
          <div className={styles.content}>{children}</div>
        </main>

        <MoreMenu overdue={viewer.overdue} userName={viewer.userName} role={ROLE[viewer.role] ?? viewer.role} agencyName={viewer.agencyName} signOut={signOutAction} />
      </div>
    </ToastProvider>
  );
}
