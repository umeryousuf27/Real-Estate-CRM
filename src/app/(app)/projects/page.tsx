import { ProjectsScreen } from "@/features/projects/projects-screen";
import { requireViewer } from "@/server/context";
import { deps } from "@/server/infrastructure/container";
import { projectRows, selectOptions } from "@/server/queries";

export const metadata = { title: "Projects" };

export default async function Page() {
  const v = await requireViewer();
  const d = deps();
  const opts = await selectOptions(d, v.ctx);
  const rows = await projectRows(d, v.ctx);
  return (
    <ProjectsScreen
      rows={rows}
      agencyName={v.agency.name}
      canManage={v.ctx.role !== "agent"}
      team={opts.team.filter((u) => u.role !== "owner")}
    />
  );
}
