import Link from "next/link";
import { DashboardShell } from "./shell";
import { MaterialIcon } from "./material-icon";
import { SitesManager } from "./sites-manager";
import type { SiteWithStats, Check } from "@/domain/types";
import { formatUptime, formatMs, timeAgo } from "@/domain/utils";
import type { DashboardUser } from "./get-user";

interface DashboardOverviewProps {
  user: DashboardUser | null;
  sites: SiteWithStats[];
  checks: Check[];
  query?: string;
  minInterval?: number;
}

const ICONS = ["language", "database", "image", "dns", "cloud", "hub"];

export async function DashboardOverview({
  user,
  sites,
  checks,
  query,
  minInterval,
}: DashboardOverviewProps) {
  const activeSites = sites.filter((s) => s.uptime >= 0);
  const avgUptime =
    activeSites.length > 0
      ? activeSites.reduce((sum, s) => sum + s.uptime, 0) / activeSites.length
      : 100;

  const alerts = checks
    .filter((c) => c.status !== "ok")
    .slice(0, 3)
    .map((c) => ({ check: c, site: sites.find((s) => s.id === c.siteId) }));

  const trendData = [...checks].slice(0, 20).reverse();

  return (
    <DashboardShell user={user} active="dashboard" title="Site Monitor">
      <div className="space-y-6">
        {/* Dashboard Header */}
        <div className="flex items-end justify-between">
          <div className="min-w-0">
            <h2 className="mb-2 text-[32px] font-semibold tracking-[-0.01em] text-on-surface">
              Global Overview
            </h2>
            <p className="text-base text-on-surface-variant">
              {query?.trim()
                ? `Resultados para "${query.trim()}" (${sites.length}). `
                : `Monitoreando ${sites.length} endpoint${sites.length !== 1 ? "s" : ""}. `}
              {sites.length > 0 ? (query?.trim() ? "" : "Algunos sistemas operativos hay datos.") : query?.trim() ? "Sin coincidencias." : "Sin sitios aún."}
            </p>
            {query?.trim() && sites.length === 0 && (
              <Link href="/dashboard" className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                Limpiar búsqueda
              </Link>
            )}
          </div>
          <div className="hidden shrink-0 sm:block">
            <span className="flex items-center gap-1 rounded-full bg-primary-container/20 px-3 py-1 text-xs font-semibold text-on-primary-container">
              <span className="h-2 w-2 rounded-full bg-primary-container"></span>
              Última comprobación: ahora
            </span>
          </div>
        </div>

        {/* Top Bento Section */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Hero Metric: Global Score */}
          <div className="glass-panel relative flex min-h-[300px] flex-col justify-between overflow-hidden rounded-xl p-6 lg:col-span-4">
            <div className="ambient-glow -left-20 -top-20"></div>
            <div className="relative z-10 flex items-start justify-between">
              <h3 className="text-2xl font-semibold text-on-surface">Global Score</h3>
            </div>
            <div className="relative z-10 mt-4 flex flex-1 flex-col items-center justify-center">
              <div className="relative flex h-48 w-48 items-center justify-center">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
                  <circle
                    className="text-surface-variant opacity-50"
                    cx="50"
                    cy="50"
                    fill="none"
                    r="45"
                    stroke="currentColor"
                    strokeWidth="6"
                  />
                  <circle
                    className="text-primary-container"
                    cx="50"
                    cy="50"
                    fill="none"
                    r="45"
                    stroke="currentColor"
                    strokeDasharray="282.7"
                    strokeDashoffset={String(282.7 * (1 - Math.min(avgUptime, 100) / 100))}
                    strokeLinecap="round"
                    strokeWidth="8"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[48px] font-bold leading-[56px] tracking-[-0.02em] text-on-surface">
                    {Math.round(avgUptime)}
                    <span className="text-2xl text-outline">%</span>
                  </span>
                  <span className="mt-1 flex items-center text-xs font-semibold text-primary">
                    <MaterialIcon name="trending_up" className="text-[14px]" />
                    uptime
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Active Monitors Grid */}
          <div className="grid grid-cols-1 gap-4 lg:col-span-8 md:grid-cols-2">
            {sites.slice(0, 3).map((site, idx) => (
              <Link
                key={site.id}
                href={`/dashboard/${site.id}`}
                className="glass-card flex cursor-pointer flex-col gap-4 rounded-xl p-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-black/5 bg-surface shadow-sm">
                      <MaterialIcon
                        name={ICONS[idx % ICONS.length]}
                        className={
                          idx % 3 === 1
                            ? "text-secondary"
                            : idx % 3 === 2
                              ? "text-tertiary"
                              : "text-primary"
                        }
                      />
                    </div>
                    <div className="min-w-0">
                      <h4 className="truncate text-sm font-semibold text-on-surface">
                        {site.name ?? site.url}
                      </h4>
                      <span className="truncate text-xs text-outline">{site.url}</span>
                    </div>
                  </div>
                  <span className="rounded bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">
                    {formatMs(site.avgResponseMs)}
                  </span>
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs text-outline">
                    <span>Uptime 24h</span>
                    <span>{formatUptime(site.uptime)}</span>
                  </div>
                  <Sparkbars uptime={site.uptime} />
                </div>
              </Link>
            ))}
            {sites.length === 0 && (
              <Link
                href="/dashboard/new"
                className="glass-card flex cursor-pointer flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed border-outline-variant/50 bg-transparent p-4 md:col-span-2"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container text-outline">
                  <MaterialIcon name="add" />
                </div>
                <span className="text-sm font-medium text-on-surface-variant">
                  Agrega tu primer monitor
                </span>
              </Link>
            )}
            {sites.length > 0 && sites.length < 4 && (
              <Link
                href="/dashboard/new"
                className="glass-card flex cursor-pointer flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed border-outline-variant/50 bg-transparent p-4 shadow-none hover:border-primary/50 hover:bg-surface/50"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container text-outline">
                  <MaterialIcon name="add" />
                </div>
                <span className="text-sm font-medium text-on-surface-variant">
                  Add New Monitor
                </span>
              </Link>
            )}
          </div>
        </div>

        {/* Mis Sitios */}
        <section className="glass-panel rounded-xl p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-semibold text-on-surface">Mis Sitios</h3>
              <p className="text-sm text-on-surface-variant">
                Administra el título y el intervalo de chequeo de tus monitores.
              </p>
            </div>
            <Link
              href="/dashboard/new"
              className="flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-fixed-variant"
            >
              <MaterialIcon name="add" className="text-[18px]" />
              Nuevo monitor
            </Link>
          </div>
          <SitesManager sites={sites} minInterval={minInterval} />
        </section>

        {/* Trends & Alerts Section */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Performance Trends */}
          <div className="glass-panel flex flex-col rounded-xl p-6 lg:col-span-2">
            <div className="mb-6 flex items-center justify-between">
              <h3 className="text-2xl font-semibold text-on-surface">
                Response Time Trends
              </h3>
              <select className="block rounded-lg border border-outline-variant/30 bg-surface p-2 text-sm text-on-surface focus:border-primary focus:ring-primary">
                <option>Últimas 24 horas</option>
                <option>Últimos 7 días</option>
              </select>
            </div>
            <TrendChart checks={trendData} />
          </div>

          {/* Recent Alerts */}
          <div className="glass-panel flex flex-col rounded-xl p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-2xl font-semibold text-on-surface">Recent Alerts</h3>
              <Link
                href="/dashboard/alerts"
                className="text-sm text-primary hover:underline"
              >
                Ver todas
              </Link>
            </div>
            <div className="flex max-h-[250px] flex-1 flex-col gap-3 overflow-y-auto pr-2">
              {alerts.length === 0 ? (
                <p className="py-8 text-center text-sm text-on-surface-variant opacity-70">
                  No hay alertas recientes
                </p>
              ) : (
                alerts.map(({ check, site }) => (
                  <div
                    key={check.id}
                    className="flex items-start gap-3 rounded-lg border border-outline-variant/20 bg-surface-container-low p-3"
                  >
                    <div
                      className={
                        "mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full " +
                        (check.status === "critical"
                          ? "bg-error-container/30"
                          : "bg-secondary-container/30")
                      }
                    >
                      <MaterialIcon
                        name={check.status === "critical" ? "warning" : "info"}
                        className={"text-[16px] " + (check.status === "critical" ? "text-error" : "text-secondary")}
                      />
                    </div>
                    <div className="min-w-0">
                      <h4 className="truncate text-sm font-semibold text-on-surface">
                        {site?.name ?? "Sitio"}{" "}
                        {check.status === "critical" ? "caído" : "lento"}
                      </h4>
                      <p className="mt-1 truncate text-xs text-on-surface-variant">
                        {check.error ?? `${check.statusCode ?? "Sin código"} · ${formatMs(check.responseMs)}`}
                      </p>
                      <span className="mt-2 block text-[10px] text-outline">
                        {timeAgo(new Date(check.checkedAt))}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}

function Sparkbars({ uptime }: { uptime: number }) {
  const bars = 20;
  return (
    <div className="flex h-6 gap-[2px] overflow-hidden rounded bg-surface-container-high">
      {Array.from({ length: bars }).map((_, i) => {
        const opacity = [80, 90, 100, 80, 90, 100, 70, 90][i % 8];
        const down = i === 7 && uptime < 100;
        return (
          <div
            key={i}
            className={`flex-1 ${down ? "chart-bar-down" : "chart-bar-up"}`}
            style={{ opacity: opacity / 100 }}
          />
        );
      })}
    </div>
  );
}

function TrendChart({ checks }: { checks: Check[] }) {
  const ys = checks.slice(0, 10).map((c) => c.responseMs ?? 0);
  const max = Math.max(...ys, 1);
  const linePts = ys.map((y, i) => {
    const x = (i / Math.max(ys.length - 1, 1)) * 100;
    const yy = 100 - (y / max) * 70 - 15;
    return [x, yy] as const;
  });
  const areaPath =
    `M${linePts[0]?.[0] ?? 0},100 ` +
    linePts.map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`).join(" ") +
    " L100,100 Z";
  const linePath =
    "M" + linePts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" L");

  return (
    <div className="relative mt-4 h-48 w-full flex-1">
      <div className="absolute left-0 top-0 flex h-full w-8 flex-col justify-between pb-6 pr-2 text-right text-xs text-outline">
        <span>{max}</span>
        <span>{Math.round(max / 2)}</span>
        <span>0</span>
      </div>
      <div className="relative ml-10 h-full border-b border-l border-outline-variant/20 pb-6">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="absolute w-full border-t border-outline-variant/10"
            style={{ top: `${(i / 4) * 100}%` }}
          />
        ))}
        <svg
          className="absolute inset-0 h-[calc(100%-24px)] w-full overflow-visible"
          preserveAspectRatio="none"
          viewBox="0 0 100 100"
        >
          <defs>
            <linearGradient id="swLineGrad" x1="0%" x2="0%" y1="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(45, 212, 191, 0.4)" />
              <stop offset="100%" stopColor="rgba(45, 212, 191, 0.0)" />
            </linearGradient>
          </defs>
          <path d={areaPath} fill="url(#swLineGrad)" />
          <path
            className="text-primary-container"
            d={linePath}
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="2"
          />
        </svg>
        <div className="absolute bottom-0 flex w-full translate-y-full justify-between pt-2 text-xs text-outline">
          {["L", "M", "X", "J", "V", "S", "D"].map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
