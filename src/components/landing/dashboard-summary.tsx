"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { MaterialIcon } from "@/components/dashboard/material-icon";
import type { SiteWithStats } from "@/domain/types";
import { formatUptime, formatMs } from "@/domain/utils";

const ICONS = ["language", "database", "image", "dns", "cloud", "hub"];

export function LandingDashboardSummary() {
  const { isSignedIn, isLoaded } = useUser();
  const [sites, setSites] = useState<SiteWithStats[] | null>(null);

  useEffect(() => {
    if (!isSignedIn) return;
    let alive = true;
    fetch("/api/sites")
      .then((res) => (res.ok ? (res.json() as Promise<SiteWithStats[]>) : []))
      .then((data) => {
        if (alive) setSites(data);
      })
      .catch(() => {
        /* conserva el estado vacío si la red falla */
      });
    return () => {
      alive = false;
    };
  }, [isSignedIn]);

  if (!isLoaded || !isSignedIn || sites === null) return null;

  const activeSites = sites.filter((s) => s.uptime >= 0);
  const avgUptime =
    activeSites.length > 0
      ? activeSites.reduce((sum, s) => sum + s.uptime, 0) / activeSites.length
      : 100;
  const avgResponse =
    activeSites.length > 0
      ? Math.round(
          activeSites.reduce((sum, s) => sum + s.avgResponseMs, 0) /
            activeSites.length
        )
      : 0;
  const alerts = sites.filter((s) => s.lastCheck && s.lastCheck.status !== "ok");

  return (
    <section className="mx-auto w-full max-w-[1200px] px-6 lg:px-8">
      <div className="rounded-2xl border border-white/40 bg-surface-container-lowest p-6 shadow-[0_20px_50px_rgba(0,0,0,0.06)] lg:p-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-surface-container pb-4">
          <div className="flex items-center gap-2">
            <MaterialIcon name="monitor_heart" className="text-primary" />
            <h2 className="text-2xl font-semibold text-on-surface">
              Tu panel de control
            </h2>
          </div>
          <Link
            href="/dashboard"
            className="flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            Abrir dashboard completo
            <MaterialIcon name="arrow_forward" className="text-[16px]" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="relative flex flex-col overflow-hidden rounded-xl border border-outline-variant/20 bg-surface-container-low/40 p-6 lg:col-span-4">
            <div className="ambient-glow -left-20 -top-20"></div>
            <div className="relative z-10">
              <h3 className="font-semibold text-on-surface">Uptime global</h3>
            </div>
            <div className="relative z-10 mt-4 flex flex-1 flex-col items-center justify-center">
              <div className="relative flex h-40 w-40 items-center justify-center">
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
                    strokeDashoffset={String(
                      282.7 * (1 - Math.min(avgUptime, 100) / 100)
                    )}
                    strokeLinecap="round"
                    strokeWidth="8"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[40px] font-bold leading-[48px] tracking-[-0.02em] text-on-surface">
                    {Math.round(avgUptime)}
                    <span className="text-xl text-outline">%</span>
                  </span>
                  <span className="mt-1 text-xs font-semibold text-primary">uptime</span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-8">
            <StatCard
              href="/dashboard"
              icon="hub"
              label="Sitios monitoreados"
              value={String(sites.length)}
            />
            <StatCard
              href="/dashboard/alerts"
              icon="notifications_active"
              label="Alertas activas"
              value={String(alerts.length)}
            />
            <StatCard
              href="/dashboard"
              icon="timer"
              label="Respuesta media"
              value={formatMs(avgResponse)}
            />
          </div>
        </div>

        <div className="mt-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-semibold text-on-surface">Mis sitios</h3>
            <Link
              href="/dashboard/new"
              className="flex items-center gap-1 rounded-lg border border-outline-variant/40 px-3 py-1.5 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container"
            >
              <MaterialIcon name="add" className="text-[18px]" />
              Nuevo monitor
            </Link>
          </div>

          {sites.length === 0 ? (
            <Link
              href="/dashboard/new"
              className="glass-card flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-outline-variant/50 p-8 text-center"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container text-outline">
                <MaterialIcon name="add" />
              </div>
              <div>
                <p className="font-medium text-on-surface">
                  Agrega tu primer monitor
                </p>
                <p className="mt-1 text-sm text-on-surface-variant">
                  Vigila la disponibilidad de tu primer sitio en minutos.
                </p>
              </div>
            </Link>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {sites.map((site, idx) => (
                <Link
                  key={site.id}
                  href={`/dashboard/${site.id}`}
                  className="glass-card flex items-center justify-between gap-3 rounded-xl p-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-black/5 bg-surface shadow-sm">
                      <MaterialIcon
                        name={ICONS[idx % ICONS.length]}
                        className="text-primary"
                      />
                    </div>
                    <div className="min-w-0">
                      <h4 className="truncate text-sm font-semibold text-on-surface">
                        {site.name ?? site.url}
                      </h4>
                      <span className="truncate text-xs text-outline">
                        {site.url}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">
                      {formatUptime(site.uptime)}
                    </span>
                    <span className="text-xs text-outline">
                      {formatMs(site.avgResponseMs)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function StatCard({
  href,
  icon,
  label,
  value,
}: {
  href: string;
  icon: string;
  label: string;
  value: string;
}) {
  return (
    <Link
      href={href}
      className="glass-card flex flex-col gap-2 rounded-xl p-5"
    >
      <span className="flex items-center gap-2 text-sm text-on-surface-variant">
        <MaterialIcon name={icon} className="text-[18px] text-primary" />
        {label}
      </span>
      <span className="text-3xl font-bold tracking-[-0.02em] text-on-surface">
        {value}
      </span>
    </Link>
  );
}