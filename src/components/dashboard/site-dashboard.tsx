import type { User } from "@clerk/nextjs/server";
import { DashboardShell } from "./shell";
import { MaterialIcon } from "./material-icon";
import type { DashboardData, Check } from "@/domain/types";
import { formatMs, formatUptime, timeAgo } from "@/domain/utils";

interface SiteDashboardProps {
  data: DashboardData;
  user?: User | null;
}

export default function SiteDashboard({ data, user }: SiteDashboardProps) {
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

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* Core Web Vitals + Uptime */}
          <div className="space-y-6 xl:col-span-2">
            <h2 className="text-2xl font-semibold text-on-surface">Core Web Vitals</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <VitalCard
                label="LCP"
                sub="Largest Contentful Paint"
                icon="speed"
                value={formatMs(lastCheck?.responseMs ?? null)}
                note="Repuesta promedio"
                color="text-primary-container"
                tone="text-primary"
              />
              <VitalCard
                label="Uptime"
                sub="Disponibilidad 24h"
                icon="check_circle"
                value={formatUptime(stats.uptime)}
                note={`${stats.totalChecks} chequeos`}
                color="text-secondary-container"
                tone="text-secondary"
              />
              <VitalCard
                label="Status"
                sub="Estado actual"
                icon="layers"
                value={statusLabel}
                note={down ? "Con incidencias" : "Operativo"}
                color="text-tertiary-container"
                tone="text-tertiary"
              />
            </div>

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
          </div>

          {/* Side Info / Quick Stats */}
          <div className="space-y-6">
            <div className="glass-panel rounded-xl p-6">
              <h3 className="mb-4 text-lg font-semibold text-on-surface">
                SSL Certificate
              </h3>
              <div className="mb-4 flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <MaterialIcon name="lock" />
                </div>
                <div>
                  <p className="text-sm font-bold text-on-surface">Válido</p>
                  <p className="text-xs text-on-surface-variant">
                    {site.expiresAt
                      ? `Expira: ${new Date(site.expiresAt).toLocaleDateString("es-ES")}`
                      : "Sin fecha de caducidad"}
                  </p>
                </div>
              </div>
              <div className="mb-4 h-px w-full bg-outline-variant/20"></div>
              <div className="mb-2 flex justify-between text-xs">
                <span className="text-on-surface-variant">Intervalo</span>
                <span className="font-medium text-on-surface">
                  Cada {site.intervalMinutes} min
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-on-surface-variant">URL</span>
                <span className="max-w-[160px] truncate font-medium text-on-surface">
                  {site.url}
                </span>
              </div>
            </div>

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
              </div>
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

function VitalCard({
  label,
  sub,
  icon,
  value,
  note,
  color,
  tone,
}: {
  label: string;
  sub: string;
  icon: string;
  value: string;
  note: string;
  color: string;
  tone: string;
}) {
  return (
    <div className="glass-panel group relative overflow-hidden rounded-xl p-4">
      <div className="absolute inset-0 bg-primary-container/5 opacity-0 transition-opacity group-hover:opacity-100"></div>
      <div className="mb-4 flex items-start justify-between">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            {label}
          </h3>
          <p className="text-xs text-on-surface-variant/60">{sub}</p>
        </div>
        <MaterialIcon name={icon} className={color} />
      </div>
      <div className="mb-1 text-[32px] font-semibold tracking-[-0.01em] text-on-surface">
        {value}
      </div>
      <div className={`flex items-center gap-1 text-xs ${tone}`}>
        <MaterialIcon name="check_circle" className="text-[16px]" />
        {note}
      </div>
    </div>
  );
}

function UptimeBars({ checks }: { checks: Check[] }) {
  // Build up to 30 bars representing availability per group
  const groups = Array.from({ length: 30 }).map((_, gi) => {
    const slice = checks.slice(gi * 8, gi * 8 + 8);
    if (slice.length === 0) return 100;
    const ok = slice.filter((c) => c.status === "ok").length;
    return (ok / slice.length) * 100;
  });

  return (
    <div className="flex h-32 w-full items-end gap-1">
      {groups.map((pct, i) => (
        <div
          key={i}
          title={`Día ${i + 1}: ${Math.round(pct)}%`}
          className={
            "flex-1 cursor-pointer rounded-t-sm transition-opacity hover:opacity-80 " +
            (pct < 100 ? "chart-bar-down" : "chart-bar-up")
          }
          style={{ height: `${Math.max(pct, 8)}%` }}
        />
      ))}
    </div>
  );
}
