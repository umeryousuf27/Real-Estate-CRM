import { cookies } from "next/headers";
import { AppShell } from "@/components/shell/app-shell";
import { requireViewer } from "@/server/context";
import { deps } from "@/server/infrastructure/container";
import { followUpBoard } from "@/server/queries";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const v = await requireViewer();
  const overdue = (await followUpBoard(deps(), v.ctx)).overdue.length;
  const collapsed = (await cookies()).get("nav")?.value === "collapsed";
  return (
    <AppShell viewer={{ userName: v.user.name, role: v.user.role, agencyName: v.agency.name, overdue }} collapsed={collapsed}>
      {children}
    </AppShell>
  );
}
