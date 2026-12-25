import { LeadForm } from "@/features/lead/lead-form";
import { requireViewer } from "@/server/context";
import { deps } from "@/server/infrastructure/container";
import { selectOptions } from "@/server/queries";

export const metadata = { title: "Add lead" };

export default async function Page() {
  const v = await requireViewer();
  return <LeadForm options={selectOptions(deps(), v.ctx)} viewer={{ id: v.user.id, role: v.user.role }} />;
}
