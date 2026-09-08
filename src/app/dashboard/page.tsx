import { auth } from "@clerk/nextjs/server";
import { getSitesByUserId, getRecentChecksByUser } from "@/application/site-service";
import { getUserByClerkId } from "@/application/user-service";
import { minIntervalForPlan, type PlanTier } from "@/domain/plans";
import { DashboardOverview } from "@/components/dashboard/overview";
import { getDashboardUser } from "@/components/dashboard/get-user";

export const dynamic = "force-dynamic";

interface DashboardPageProps {
  searchParams: Promise<{ q?: string }>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const { userId } = await auth();
  if (!userId) return null;

  const { q } = await searchParams;

  const [dashUser, dbUser, sites, checks] = await Promise.all([
    getDashboardUser(),
    getUserByClerkId(userId),
    getSitesByUserId(userId),
    getRecentChecksByUser(userId, 2000),
  ]);

  const filteredSites = q?.trim()
    ? sites.filter((s) =>
        (s.name ?? s.url).toLowerCase().includes(q.trim().toLowerCase())
      )
    : sites;

  const minInterval = minIntervalForPlan(dbUser ? (dbUser.plan as PlanTier) : null);

  return (
    <DashboardOverview
      user={dashUser}
      sites={filteredSites}
      checks={checks}
      query={q}
      minInterval={minInterval}
    />
  );
}
