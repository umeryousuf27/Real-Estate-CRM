import { notFound } from "next/navigation";
import { LeadDetailView } from "@/features/lead/lead-detail";
import { requireViewer } from "@/server/context";
import { deps } from "@/server/infrastructure/container";
import { leadDetail } from "@/server/queries";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const v = await requireViewer();
  return { title: (await leadDetail(deps(), v.ctx, (await params).id))?.lead.name ?? "Lead not found" };
}

export default async function Page({ params }: Props) {
  const v = await requireViewer();
  // Another agent's lead looks exactly like one that doesn't exist.
  const detail = await leadDetail(deps(), v.ctx, (await params).id);
  if (!detail) notFound();
  return <LeadDetailView detail={detail} now={v.ctx.now} />;
}
