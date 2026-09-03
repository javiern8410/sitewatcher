import { redirect, notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { getSiteByUuid, getDashboardData } from "@/application/site-service";
import { checkSiteById } from "@/application/monitor-service";
import { getLatestAudit } from "@/application/audit-service";
import { getLatestSsl } from "@/application/ssl-service";
import { getUserByClerkId } from "@/application/user-service";
import { getLimitsForPlan, type PlanTier } from "@/domain/plans";
import SiteDashboard from "@/components/dashboard/site-dashboard";
import { getDashboardUser } from "@/components/dashboard/get-user";

export const dynamic = "force-dynamic";

export default async function PrivateSiteDashboardPage({
  params,
}: {
  params: Promise<{ uuid: string }>;
}) {
  const { uuid } = await params;
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const site = await getSiteByUuid(uuid);
  if (!site) notFound();

  let hasPreview = false;
  if (site.userId) {
    const user = await getUserByClerkId(userId);
    const isOwner = user && user.id === site.userId;
    if (!isOwner) notFound();
    hasPreview = getLimitsForPlan((user?.plan as PlanTier) ?? null).hasPreview;
  }

  await checkSiteById(uuid);

  const [data, dashUser, audit, ssl] = await Promise.all([
    getDashboardData(uuid),
    getDashboardUser(),
    getLatestAudit(uuid),
    getLatestSsl(uuid),
  ]);
  if (!data) notFound();

  return (
    <SiteDashboard
      data={data}
      user={dashUser}
      audit={audit}
      ssl={ssl}
      hasPreview={hasPreview}
    />
  );
}
