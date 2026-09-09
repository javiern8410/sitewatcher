"use client";

import { useEffect, useState } from "react";
import { MaterialIcon } from "@/components/dashboard/material-icon";
import type { SiteWithStats } from "@/domain/types";
import type { PublicCheckFeed } from "@/application/site-service";
import { formatUptime, formatMs, timeAgo } from "@/domain/utils";

interface FeedData {
  sites: SiteWithStats[];
  checks: PublicCheckFeed[];
}

const nf = new Intl.NumberFormat("es-ES");

export function CommunityFeed() {
  const [data, setData] = useState<FeedData | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/public/feed")
      .then((res) => (res.ok ? (res.json() as Promise<FeedData>) : null))
      .then((json) => {
        if (alive && json) setData(json);
      })
      .catch(() => {
        /* conserva el estado vacío si la red falla */
      });
    return () => {
      alive = false;
    };
  }, []);

  const sites = data?.sites ?? [];
  const checks = data?.checks ?? [];

  const communityUptime =
    sites.length > 0
      ? sites.reduce((sum, s) => sum + s.uptime, 0) / sites.length
      : 100;
  const communityChecks = sites.reduce((sum, s) => sum + s.totalChecks, 0);

  return (
    <>
      {/* Community metrics */}
      <section className="bg-surface-container-low px-6 py-12 lg:px-8">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-8 text-center md:grid-cols-3">
          <MetricCard
            value={data ? `${communityUptime.toFixed(2)}%` : "—"}
            label="Disponibilidad de la comunidad"
          />
          <MetricCard
            value={data ? nf.format(sites.length) : "—"}
            label="Sitios públicos monitoreados"
          />
          <MetricCard
            value={data ? nf.format(communityChecks) : "—"}
            label="Chequeos en las últimas 24 h"
          />
        </div>
      </section>

      {/* Live telemetry */}
      <section className="bg-surface-container-low px-6 py-20 lg:px-8">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-primary-container/40 px-3 py-1.5 text-xs font-semibold text-on-primary-container">
              <MaterialIcon name="bolt" className="text-[16px]" />
              Telemetría en vivo
            </div>
            <h2 className="mb-6 text-3xl font-semibold tracking-[-0.01em] text-on-surface">
              Chequeos en tiempo real y análisis de tendencias
            </h2>
            <p className="mb-6 text-lg leading-8 text-on-surface-variant">
              Mira cómo fluye la telemetría de los sitios públicos de la
              comunidad. Nuestro motor comprueba los endpoints cada pocos
              minutos y deja gráficos de respuesta listos al instante.
            </p>
            <ul className="mb-8 space-y-4 text-base text-on-surface">
              {[
                "Cero configuración de código requerida",
                "Supervisión avanzada del handshake SSL",
                "Validación de códigos de estado HTTP",
              ].map((item) => (
                <li key={item} className="flex items-center gap-3">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-container text-xs font-bold text-primary">
                    <MaterialIcon name="done" className="text-[14px]" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-7">
            <LiveFeed checks={checks} loading={!data} />
          </div>
        </div>
      </section>

      {/* Community monitors */}
      <section
        id="comunidad"
        className="bg-surface scroll-mt-24 px-6 py-24 lg:px-8"
      >
        <div className="mx-auto w-full max-w-[1440px]">
          <h2 className="text-3xl font-semibold tracking-[-0.01em] text-on-surface">
            Sitios monitoreados en la comunidad
          </h2>
          <p className="mt-2 text-on-surface-variant">
            Status pages públicas de la comunidad. Explora proyectos y el
            estado de sus servicios, o comparte la tuya.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data === null ? (
              Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-[104px] animate-pulse rounded-xl bg-surface-container-low"
                />
              ))
            ) : sites.length === 0 ? (
              <p className="col-span-full text-center text-on-surface-variant">
                Aún no hay sitios monitoreados. ¡Sé el primero!
              </p>
            ) : (
              sites.map((site, idx) => (
                <a
                  key={site.id}
                  href={`/public/${site.id}`}
                  className="flex cursor-pointer flex-col gap-4 rounded-xl border border-white/60 bg-surface-container-lowest p-4 shadow-sm transition-all hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-container shadow-sm">
                        <MaterialIcon
                          name="language"
                          className={idx % 2 === 0 ? "text-primary" : "text-secondary"}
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
                    <span className="rounded bg-primary-container/40 px-2 py-1 text-xs font-semibold text-on-primary-container">
                      {formatUptime(site.uptime)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-outline">
                    <span>RMS: {formatMs(site.avgResponseMs)}</span>
                    <span>{site.totalChecks} chequeos</span>
                  </div>
                </a>
              ))
            )}
          </div>
        </div>
      </section>
    </>
  );
}

function MetricCard({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl border border-white/60 bg-surface-container-lowest p-8 text-center shadow-sm">
      <div className="mb-2 text-[48px] font-bold leading-[56px] tracking-[-0.02em] text-primary">
        {value}
      </div>
      <div className="text-sm font-semibold uppercase tracking-wider text-on-surface-variant">
        {label}
      </div>
    </div>
  );
}

function LiveFeed({
  checks,
  loading,
}: {
  checks: PublicCheckFeed[];
  loading: boolean;
}) {
  return (
    <div className="rounded-2xl border border-white/80 bg-surface-container-lowest p-6 shadow-xl">
      <div className="mb-4 flex items-center justify-between border-b border-surface-container pb-4">
        <div className="flex items-center gap-2">
          <MaterialIcon name="rss_feed" className="text-[20px] text-primary" />
          <span className="text-sm font-semibold text-on-surface">
            Streaming de eventos en vivo
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 animate-ping rounded-full bg-primary"></span>
          <span className="text-xs text-on-surface-variant">En vivo</span>
        </div>
      </div>
      <div className="space-y-3">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-[52px] animate-pulse rounded-xl bg-surface-container-low"
            />
          ))
        ) : checks.length === 0 ? (
          <p className="rounded-xl bg-surface-container-low p-4 text-center text-sm text-on-surface-variant">
            Aún no hay actividad reciente de los sitios públicos.
          </p>
        ) : (
          checks.map((c) => {
            const chip =
              c.status === "ok"
                ? "bg-primary-container/50 text-on-primary-container"
                : c.status === "warning"
                  ? "bg-tertiary-container/50 text-on-tertiary-container"
                  : "bg-error-container text-on-error-container";
            const label =
              c.status === "ok"
                ? "OK"
                : c.status === "warning"
                  ? "Lento"
                  : "Caído";
            const chipText = c.statusCode ? `${c.statusCode} ${label}` : label;
            return (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-xl bg-surface-container-low p-3 text-sm"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className={`rounded px-2 py-0.5 text-xs font-bold ${chip}`}>
                    {chipText}
                  </span>
                  <span className="truncate font-medium text-on-surface">
                    {c.url}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-4 text-on-surface-variant">
                  <span>{formatMs(c.responseMs)}</span>
                  <span className="text-xs">{timeAgo(new Date(c.checkedAt))}</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}