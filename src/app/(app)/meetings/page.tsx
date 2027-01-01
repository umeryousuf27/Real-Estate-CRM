import { Meetings } from "@/features/meetings/meetings";
import { parseWeek, weekRange } from "@/features/meetings/week";
import { requireViewer } from "@/server/context";
import { deps } from "@/server/infrastructure/container";
import { isClosed } from "@/server/domain/types";
import { leadRows, meetingsBetween, selectOptions } from "@/server/queries";

export const metadata = { title: "Meetings" };

export default async function Page({ searchParams }: { searchParams: Promise<{ week?: string | string[] }> }) {
  const v = await requireViewer();
  const d = deps();
  const week = parseWeek((await searchParams).week, v.ctx.now);
  const { from, to } = weekRange(week);
  // Closed leads are done with; only open ones can be booked (as in the prototype).
  const leads = (await leadRows(d, v.ctx, { sort: "name" }))
    .filter((l) => !isClosed(l.stage))
    .map(({ id, name, projectId, projectName }) => ({ id, name, projectId, projectName }));
  const meetings = await meetingsBetween(d, v.ctx, from, to);
  const { projects } = await selectOptions(d, v.ctx);
  return <Meetings week={week} now={v.ctx.now} meetings={meetings} leads={leads} projects={projects} />;
}
