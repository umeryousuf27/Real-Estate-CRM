import { cookies } from "next/headers";
import { AppShell } from "@/components/shell/app-shell";
import { requireViewer } from "@/server/context";
import { deps } from "@/server/infrastructure/container";
import { followUpBoard, prewarm } from "@/server/queries";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const v = await requireViewer();
  const d = deps();
  await prewarm(d, v.ctx); // one parallel batch warms the read cache for this whole request (layout + page)
  const overdue = (await followUpBoard(d, v.ctx)).overdue.length;
  const collapsed = (await cookies()).get("nav")?.value === "collapsed";
  return (
    <AppShell viewer={{ userName: v.user.name, role: v.user.role, agencyName: v.agency.name, overdue }} collapsed={collapsed}>
      {children}
    </AppShell>
  );
}
