import { auth } from "@clerk/nextjs/server";
import { getDashboardUser } from "@/components/dashboard/get-user";
import { getOrCreateUserSettings } from "@/application/user-settings-service";
import { SettingsDashboard } from "@/components/dashboard/settings-view";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { userId } = await auth();
  if (!userId) return null;

  const [dashUser, settings] = await Promise.all([
    getDashboardUser(),
    getOrCreateUserSettings(userId),
  ]);

  return <SettingsDashboard user={dashUser} settings={settings} />;
}