import { SettingsScreen } from "@/features/settings/settings-screen";
import { requireViewer } from "@/server/context";
import { deps } from "@/server/infrastructure/container";
import { settingsView } from "@/server/queries";

export const metadata = { title: "Settings" };

export default async function Page() {
  const v = await requireViewer();
  const view = await settingsView(deps(), v.ctx);
  return <SettingsScreen view={view} />;
}
