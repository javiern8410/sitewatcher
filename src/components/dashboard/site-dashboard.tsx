import type { User } from "@clerk/nextjs/server";
import { DashboardShell } from "./shell";
import { MaterialIcon } from "./material-icon";
import SiteInsights from "./site-insights";
import SitePreview from "./site-preview";
import type { DashboardData, Check, Audit, SslInfo } from "@/domain/types";
import { formatMs, formatUptime, timeAgo } from "@/domain/utils";

interface SiteDashboardProps {
  data: DashboardData;
  user?: User | null;
  audit?: Audit | null;
  ssl?: SslInfo | null;
  hasPreview?: boolean;
}

export default function SiteDashboard({
  data,
  user,
  audit,
  ssl,
  hasPreview = false,
}: SiteDashboardProps) {
  const { site, checks, stats } = data;
  const lastCheck = checks[0];
  const up = lastCheck?.status === "ok";
  const down = lastCheck?.status === "critical";
  const statusLabel = up
    ? "Up"
    : down
      ? "Down"
      : lastCheck
        ? "Slow"
        : "Sin datos";

  const lastCheckedText = lastCheck
    ? timeAgo(new Date(lastCheck.checkedAt))
    : "sin chequeos";

  const content = (
    <div className="mx-auto w-full max-w-[1440px] space-y-6">
      {/* Hero Section */}
        <div className="mb-6 flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
          <div>
            <div className="mb-2 flex items-center gap-3">
              <h1 className="text-[48px] font-bold leading-[56px] tracking-[-0.02em] text-on-surface">
                {site.name ?? site.url}
              </h1>
              <span
                className={
                  "flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold " +
                  (down
                    ? "border-error/20 bg-error/10 text-error"
                    : "border-primary/20 bg-primary/10 text-primary")
                }
              >
                <span
                  className={
                    "h-2 w-2 rounded-full " +
                    (down ? "bg-error" : "bg-primary")
                  }
                ></span>
                {statusLabel}
              </span>
            </div>
            <p className="flex items-center gap-2 text-base text-on-surface-variant">
              <MaterialIcon name="schedule" className="text-sm" />
              Última comprobación: {lastCheckedText}
            </p>
          </div>
          <div className="flex gap-3">
            <button className="flex items-center gap-2 rounded-lg border border-outline-variant/40 px-4 py-2 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container">
              <MaterialIcon name="settings" className="text-sm" />
              Settings
            </button>
            <button className="flex items-center gap-2 rounded-lg border border-outline-variant/40 px-4 py-2 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container">
              <MaterialIcon name="download" className="text-sm" />
              Export Report
            </button>
            <button className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary shadow-sm transition-colors hover:bg-primary-fixed-dim">
              <MaterialIcon name="refresh" className="text-sm" />
              Re-check Now
            </button>
          </div>
        </div>

        <SitePreview
          siteId={site.id}
          title={site.ogTitle}
          description={site.ogDescription}
          ogImage={site.ogImage}
          favicon={site.favicon}
          url={site.url}
          updatedAt={site.previewUpdatedAt}
          hasPreview={hasPreview}
        />

        <SiteInsights siteId={site.id} initialAudit={audit ?? null} initialSsl={ssl ?? null} />

        {/* Uptime History */}
        <div className="glass-panel rounded-xl p-6">
          <div className="mb-6 flex items-center justify-between">
            <h3 className="text-lg font-semibold text-on-surface">
              Uptime History (30 días)
            </h3>
            <span className="text-sm font-bold text-primary">
              {formatUptime(stats.uptime)}
            </span>
          </div>
          <UptimeBars checks={checks} />
        </div>

        {/* Server Info */}
        <div className="glass-panel rounded-xl p-6">
          <h3 className="mb-4 text-lg font-semibold text-on-surface">
            Server Info
          </h3>
          <div className="space-y-3">
            <div className="flex justify-between text-xs">
              <span className="flex items-center gap-1 text-on-surface-variant">
                <MaterialIcon name="dns" className="text-[14px]" /> Respuesta
              </span>
              <span className="font-medium text-on-surface">
                {formatMs(stats.avgResponseMs)}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="flex items-center gap-1 text-on-surface-variant">
                <MaterialIcon name="public" className="text-[14px]" /> Último código
              </span>
              <span className="font-medium text-on-surface">
                {lastCheck?.statusCode ?? "—"}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="flex items-center gap-1 text-on-surface-variant">
                <MaterialIcon name="schedule" className="text-[14px]" /> Intervalo
              </span>
              <span className="font-medium text-on-surface">
                Cada {site.intervalMinutes} min
              </span>
            </div>
          </div>
        </div>

        {/* Diagnostic Logs Table */}
        <div className="glass-panel overflow-hidden rounded-xl">
          <div className="border-b border-outline-variant/20 p-6">
            <h3 className="text-lg font-semibold text-on-surface">Diagnostic Logs</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-surface-container/50">
                  {["Estado", "Hora", "Tiempo", "Código", "Error"].map((h) => (
                    <th
                      key={h}
                      className="p-4 text-xs font-medium text-on-surface-variant"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/10 text-sm text-on-surface">
                {checks.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-on-surface-variant">
                      Sin chequeos registrados
                    </td>
                  </tr>
                ) : (
                  checks.slice(0, 20).map((check) => (
                    <tr
                      key={check.id}
                      className="transition-colors hover:bg-surface-container/30"
                    >
                      <td className="p-4">
                        <span
                          className={
                            "inline-flex items-center gap-1 " +
                            (check.status === "ok"
                              ? "text-primary"
                              : check.status === "warning"
                                ? "text-tertiary"
                                : "text-error")
                          }
                        >
                          <MaterialIcon
                            name={
                              check.status === "ok"
                                ? "check_circle"
                                : check.status === "warning"
                                  ? "warning"
                                  : "cancel"
                            }
                            className="text-[14px]"
                          />
                          {check.status === "ok"
                            ? "OK"
                            : check.status === "warning"
                              ? "Slow"
                              : "Down"}
                        </span>
                      </td>
                      <td className="p-4">
                        {new Date(check.checkedAt).toLocaleTimeString("es-ES")}
                      </td>
                      <td className="p-4">{formatMs(check.responseMs)}</td>
                      <td className="p-4 font-mono">{check.statusCode ?? "—"}</td>
                      <td className="max-w-[220px] truncate p-4" title={check.error ?? undefined}>
                        {check.error ?? "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="border-t border-outline-variant/20 p-4 text-center">
            <button className="text-xs text-primary hover:text-primary-fixed">
              Ver todos los logs
            </button>
          </div>
        </div>
      </div>
  );

  return user ? (
    <DashboardShell user={user} active="dashboard" title="Site Monitor">
      {content}
    </DashboardShell>
  ) : (
    <div className="min-h-screen bg-background px-6 py-8 text-on-background">
      {content}
    </div>
  );
}

function UptimeBars({ checks }: { checks: Check[] }) {
  const dayMs = 24 * 60 * 60 * 1000;

  if (checks.length === 0) {
    return (
      <div className="flex h-32 w-full items-center justify-center text-sm text-on-surface-variant">
        Sin datos de disponibilidad
      </div>
    );
  }

  const newest = new Date(checks[0].checkedAt).getTime();
  const oldest = new Date(checks[checks.length - 1].checkedAt).getTime();
  const spanDays = Math.max(1, Math.ceil((newest - oldest) / dayMs));
  const numDays = Math.min(30, spanDays);

  const buckets = Array.from({ length: numDays }, () => ({ ok: 0, total: 0, start: 0 }));

  for (const check of checks) {
    const age = newest - new Date(check.checkedAt).getTime();
    const dayIdx = Math.min(numDays - 1, Math.max(0, Math.floor(age / dayMs)));
    buckets[dayIdx].total++;
    if (check.status === "ok") buckets[dayIdx].ok++;
  }

  buckets.forEach((b, i) => {
    b.start = newest - i * dayMs;
  });

  const groups = buckets.map((b) => {
    if (b.total === 0) return null;
    return Math.round((b.ok / b.total) * 100);
  });

  return (
    <div className="flex h-32 w-full items-end gap-1">
      {groups.map((pct, i) => {
        const value = pct ?? 100;
        const dayStart = new Date(buckets[i].start);
        return (
          <div
            key={i}
            title={`${dayStart.toLocaleDateString("es-ES", {
              day: "2-digit",
              month: "short",
            })}: ${pct === null ? "sin datos" : `${Math.round(value)}%`}`}
            className={
              "flex-1 cursor-pointer rounded-t-sm transition-opacity hover:opacity-80 " +
              (pct === null
                ? "chart-bar-empty"
                : value < 100
                  ? "chart-bar-down"
                  : "chart-bar-up")
            }
            style={{ height: `${Math.max(value, 8)}%` }}
          />
        );
      })}
    </div>
  );
}
