import { auth } from "@clerk/nextjs/server";
import { getSitesByUserId, getRecentChecksByUser } from "@/application/site-service";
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

  const [user, sites, checks] = await Promise.all([
    getDashboardUser(),
    getSitesByUserId(userId),
    getRecentChecksByUser(userId, 30),
  ]);

  const filteredSites = q?.trim()
    ? sites.filter((s) =>
        (s.name ?? s.url).toLowerCase().includes(q.trim().toLowerCase())
      )
    : sites;

  return (
    <DashboardOverview user={user} sites={filteredSites} checks={checks} query={q} />
  );
}
