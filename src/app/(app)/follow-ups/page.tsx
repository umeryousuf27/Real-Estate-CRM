import { FollowUpsScreen } from "@/features/follow-ups/follow-ups-screen";
import { requireViewer } from "@/server/context";
import { deps } from "@/server/infrastructure/container";
import { isClosed } from "@/server/domain/types";
import { followUpBoard, leadRows } from "@/server/queries";

export const metadata = { title: "Follow-ups" };

export default async function Page() {
  const v = await requireViewer();
  const d = deps();
  const board = await followUpBoard(d, v.ctx);
  // Closed leads need no follow-up, so the Schedule dialog leaves them out.
  const leads = (await leadRows(d, v.ctx, { sort: "name" }))
    .filter((l) => !isClosed(l.stage))
    .map((l) => ({ id: l.id, name: l.name, projectName: l.projectName }));
  return <FollowUpsScreen board={board} now={v.ctx.now} leads={leads} />;
}
