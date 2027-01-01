import { notFound } from "next/navigation";
import { LeadForm } from "@/features/lead/lead-form";
import { requireViewer } from "@/server/context";
import { deps } from "@/server/infrastructure/container";
import { leadDetail, selectOptions } from "@/server/queries";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const v = await requireViewer();
  const name = (await leadDetail(deps(), v.ctx, (await params).id))?.lead.name;
  return { title: name ? `Edit ${name}` : "Lead not found" };
}

export default async function Page({ params }: Props) {
  const v = await requireViewer();
  const detail = await leadDetail(deps(), v.ctx, (await params).id);
  if (!detail) notFound();
  const options = await selectOptions(deps(), v.ctx);
  return <LeadForm lead={detail.lead} options={options} viewer={{ id: v.user.id, role: v.user.role }} />;
}
