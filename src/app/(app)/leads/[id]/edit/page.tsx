import { notFound } from "next/navigation";
import { LeadForm } from "@/features/lead/lead-form";
import { requireViewer } from "@/server/context";
import { deps } from "@/server/infrastructure/container";
import { leadDetail, selectOptions } from "@/server/queries";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const v = await requireViewer();
  const name = leadDetail(deps(), v.ctx, (await params).id)?.lead.name;
  return { title: name ? `Edit ${name}` : "Lead not found" };
}

export default async function Page({ params }: Props) {
  const v = await requireViewer();
  const detail = leadDetail(deps(), v.ctx, (await params).id);
  if (!detail) notFound();
  return <LeadForm lead={detail.lead} options={selectOptions(deps(), v.ctx)} viewer={{ id: v.user.id, role: v.user.role }} />;
}
