import { Dashboard } from "@/features/dashboard/dashboard";
import { dashboardView } from "@/features/dashboard/view";
import { requireViewer } from "@/server/context";
import { deps } from "@/server/infrastructure/container";
import { dashboardSummary, leadRows } from "@/server/queries";

export const metadata = { title: "Dashboard" };

export default async function Page() {
  const v = await requireViewer();
  const d = deps();
  // shortcut: every visible lead goes to the client so the tape switches stages without a round trip; page per stage past a few thousand leads.
  const view = dashboardView(await dashboardSummary(d, v.ctx), await leadRows(d, v.ctx, { sort: "recent" }), v.ctx.now);
  return <Dashboard view={view} agencyName={v.agency.name} />;
}
