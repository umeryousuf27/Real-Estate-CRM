import { AppShell } from "@/components/shell/app-shell";
import { requireViewer } from "@/server/context";
import { deps } from "@/server/infrastructure/container";
import { followUpBoard } from "@/server/queries";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const v = await requireViewer();
  const overdue = followUpBoard(deps(), v.ctx).overdue.length;
  return <AppShell viewer={{ userName: v.user.name, role: v.user.role, agencyName: v.agency.name, overdue }}>{children}</AppShell>;
}
