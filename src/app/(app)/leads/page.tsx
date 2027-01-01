import { headers } from "next/headers";
import { parseFilters, type SearchParams, type View } from "@/features/leads/filters";
import { LeadsScreen } from "@/features/leads/leads-screen";
import { requireViewer } from "@/server/context";
import { deps } from "@/server/infrastructure/container";
import { leadRows, selectOptions } from "@/server/queries";

export const metadata = { title: "Leads" };

export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const v = await requireViewer();
  const sp = await searchParams;
  const filters = parseFilters(sp);
  const d = deps();
  const opts = await selectOptions(d, v.ctx);
  // Phones open on the board, wider screens on the list; the user agent picks the first paint.
  const asked = sp.view === "board" || sp.view === "list" ? (sp.view as View) : undefined;
  const view: View = asked ?? (/Mobi/i.test((await headers()).get("user-agent") ?? "") ? "board" : "list");
  const rows = await leadRows(d, v.ctx, filters);
  const total = (await leadRows(d, v.ctx)).length;
  return (
    <LeadsScreen
      rows={rows}
      total={total}
      filters={filters}
      view={view}
      now={v.ctx.now}
      agencyName={v.agency.name}
      canAssign={v.ctx.role !== "agent"}
      projects={opts.projects}
      agents={opts.team.filter((u) => u.role !== "owner")}
    />
  );
}
