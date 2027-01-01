import { redirect } from "next/navigation";
import { requireViewer } from "@/server/context";

/** The whole /admin area is for owners and managers; agents are sent back to their dashboard. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const v = await requireViewer();
  if (v.ctx.role === "agent") redirect("/dashboard");
  return <>{children}</>;
}
