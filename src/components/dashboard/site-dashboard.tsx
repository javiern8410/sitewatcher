import type { DashboardData } from "@/domain/types";
import { MetricsGrid } from "@/components/dashboard/metrics-grid";
import { StatusChart, StatusTimeline } from "@/components/dashboard/status-chart";
import { ChecksTable } from "@/components/dashboard/checks-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function SiteDashboard({ data }: { data: DashboardData }) {
  const { site, checks, stats } = data;
  const lastCheck = checks[0];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight text-[#1A1C1E]">
              {site.name ?? site.url}
            </h1>
            <Badge
              variant={
                lastCheck?.status === "ok"
                  ? "default"
                  : lastCheck?.status === "warning"
                    ? "secondary"
                    : "destructive"
              }
            >
              {lastCheck?.status === "ok"
                ? "Online"
                : lastCheck?.status === "warning"
                  ? "Advertencia"
                  : lastCheck
                    ? "Caído"
                    : "Sin datos"}
            </Badge>
          </div>
          <p className="mt-2 text-muted-foreground">{site.url}</p>
        </div>
        <p className="text-sm text-muted-foreground">
          Chequeo cada {site.intervalMinutes} minutos
          {site.expiresAt && (
            <span>
              {" "}
              · Expira: {new Date(site.expiresAt).toLocaleDateString("es-ES")}
            </span>
          )}
        </p>
      </div>

      <MetricsGrid
        uptime={stats.uptime}
        avgResponseMs={stats.avgResponseMs}
        totalChecks={stats.totalChecks}
        okChecks={stats.okChecks}
        warningChecks={stats.warningChecks}
        criticalChecks={stats.criticalChecks}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <StatusChart checks={checks} />
        <StatusTimeline checks={checks} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Chequeos recientes (24h)</CardTitle>
        </CardHeader>
        <CardContent>
          <ChecksTable checks={checks.slice(0, 50)} />
        </CardContent>
      </Card>
    </div>
  );
}
