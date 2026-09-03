import { notFound } from "next/navigation";
import { getSiteByUuid, getDashboardData } from "@/application/site-service";
import { checkSiteById } from "@/application/monitor-service";
import { getLatestAudit } from "@/application/audit-service";
import { getLatestSsl } from "@/application/ssl-service";
import SiteDashboard from "@/components/dashboard/site-dashboard";
import { Navbar } from "@/components/landing/navbar";

export const dynamic = "force-dynamic";

export default async function PublicSiteDashboardPage({
  params,
}: {
  params: Promise<{ uuid: string }>;
}) {
  const { uuid } = await params;
  const site = await getSiteByUuid(uuid);
  if (!site) notFound();

  if (!site.isPublic) notFound();

  await checkSiteById(uuid);

  const [data, audit, ssl] = await Promise.all([
    getDashboardData(uuid),
    getLatestAudit(uuid),
    getLatestSsl(uuid),
  ]);
  if (!data) notFound();

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-neutral-50">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <SiteDashboard data={data} audit={audit} ssl={ssl} hasPreview={false} />
        </div>
      </main>
    </>
  );
}
