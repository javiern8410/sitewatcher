import { auth } from "@clerk/nextjs/server";
import { getSitesByUserId, getRecentChecksByUser } from "@/application/site-service";
import { DashboardOverview } from "@/components/dashboard/overview";
import { getDashboardUser } from "@/components/dashboard/get-user";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { userId } = await auth();
  if (!userId) return null;

  const [user, sites, checks] = await Promise.all([
    getDashboardUser(),
    getSitesByUserId(userId),
    getRecentChecksByUser(userId, 30),
  ]);

  return <DashboardOverview user={user} sites={sites} checks={checks} />;
}
