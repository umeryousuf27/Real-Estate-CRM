import { notFound } from "next/navigation";
import { AgentDetailView } from "@/features/admin/agent-detail";
import { requireViewer } from "@/server/context";
import { deps } from "@/server/infrastructure/container";
import { agentDetail } from "@/server/queries/admin";

export async function generateMetadata({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const v = await requireViewer();
  const d = await agentDetail(deps(), v.ctx, userId);
  return { title: d ? d.user.name : "Agent" };
}

export default async function Page({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const v = await requireViewer();
  const d = await agentDetail(deps(), v.ctx, userId);
  if (!d) notFound();
  return <AgentDetailView d={d} now={v.ctx.now} />;
}
