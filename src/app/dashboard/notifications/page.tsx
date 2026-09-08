import { auth } from "@clerk/nextjs/server";
import { getDashboardUser } from "@/components/dashboard/get-user";
import { listNotifications } from "@/application/notifications-service";
import { NotificationsDashboard } from "@/components/dashboard/notifications-view";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const { userId } = await auth();
  if (!userId) return null;

  const [dashUser, result] = await Promise.all([
    getDashboardUser(),
    listNotifications(userId),
  ]);

  return (
    <NotificationsDashboard
      user={dashUser}
      items={result.items}
      unreadCount={result.unreadCount}
    />
  );
}