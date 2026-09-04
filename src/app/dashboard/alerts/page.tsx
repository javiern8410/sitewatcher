import { auth } from "@clerk/nextjs/server";
import { getSitesByUserId, getAlertsByUser } from "@/application/site-service";
import { DashboardAlertsView } from "@/components/dashboard/alerts-view";
import { getDashboardUser } from "@/components/dashboard/get-user";

export const dynamic = "force-dynamic";

export default async function AlertsPage({
  searchParams,
}: {
  searchParams: Promise<{ site?: string; from?: string; to?: string }>;
}) {
  const { userId } = await auth();
  if (!userId) return null;

  const params = await searchParams;
  const dayMs = 24 * 60 * 60 * 1000;
  // force-dynamic: se re-renderiza por request, Date.now() es correcto aquí
  // eslint-disable-next-line react-hooks/purity
  const defaultFrom = new Date(Date.now() - 30 * dayMs);

  const from = params.from ? new Date(params.from) : defaultFrom;
  const to = params.to ? new Date(params.to) : null;

  const [user, sites, alerts] = await Promise.all([
    getDashboardUser(),
    getSitesByUserId(userId),
    getAlertsByUser(userId, {
      siteId: params.site || undefined,
      from,
      to: to ?? undefined,
    }),
  ]);

  const siteNameById = new Map(sites.map((s) => [s.id, s.name ?? s.url]));

  const alertsWithSite = alerts.map((alert) => ({
    ...alert,
    siteName: siteNameById.get(alert.siteId) ?? "Sitio",
  }));

  return (
    <DashboardAlertsView
      user={user}
      sites={sites}
      alerts={alertsWithSite}
      from={from}
      to={to}
      selectedSiteId={params.site ?? null}
    />
  );
}
