import { AdminOverview } from "@/features/admin/admin-overview";
import { requireViewer } from "@/server/context";
import { deps } from "@/server/infrastructure/container";
import { adminOverview } from "@/server/queries/admin";

export const metadata = { title: "Admin" };

export default async function Page() {
  const v = await requireViewer();
  const data = await adminOverview(deps(), v.ctx);
  return <AdminOverview data={data} agencyName={v.agency.name} now={v.ctx.now} />;
}
