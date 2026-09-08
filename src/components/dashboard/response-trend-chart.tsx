"use client";

import { useMemo, useState } from "react";
import { AreaChart } from "@tremor/react";
import type { CustomTooltipProps } from "@tremor/react";
import type { Check, SiteWithStats } from "@/domain/types";
import { formatMs } from "@/domain/utils";

interface ResponseTrendChartProps {
  checks: Check[];
  sites: SiteWithStats[];
}

const RANGES = [
  { key: "24h", label: "Últimas 24 horas", hours: 24 },
  { key: "7d", label: "Últimos 7 días", hours: 168 },
  { key: "30d", label: "Últimos 30 días", hours: 720 },
  { key: "90d", label: "Últimos 90 días", hours: 2160 },
] as const;

type RangeKey = (typeof RANGES)[number]["key"];

const PALETTE = [
  "cyan",
  "emerald",
  "violet",
  "amber",
  "sky",
  "rose",
  "fuchsia",
  "lime",
  "indigo",
  "teal",
  "orange",
  "pink",
] as const;

const HOUR_MS = 3600_000;
const BUCKET_TARGET = 240;

function toMs(value: Date | string): number {
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Math.round(sorted[Math.max(0, idx)]);
}

function formatBucketLabel(date: Date): string {
  return `${date.toLocaleDateString("es-ES", { day: "2-digit", month: "short" })} ${date.toLocaleTimeString(
    "es-ES",
    { hour: "2-digit", minute: "2-digit" }
  )}`;
}

export function ResponseTrendChart({ checks, sites }: ResponseTrendChartProps) {
  const labelFor = useMemo(() => {
    const labelBySite = new Map<string, string>();
    const used = new Set<string>();
    for (const site of sites) {
      let label = site.name ?? site.url;
      if (used.has(label)) label = `${label} · ${site.url}`;
      let candidate = label;
      let n = 2;
      while (used.has(candidate)) candidate = `${label} ${n++}`;
      used.add(candidate);
      labelBySite.set(site.id, candidate);
    }
    return labelBySite;
  }, [sites]);

  const colorFor = useMemo(() => {
    const map = new Map<string, (typeof PALETTE)[number]>();
    sites.forEach((site, i) => map.set(site.id, PALETTE[i % PALETTE.length]));
    return map;
  }, [sites]);

  const timestamps = useMemo(
    () =>
      checks
        .map((c) => ({ id: c.id, ts: toMs(c.checkedAt) }))
        .sort((a, b) => b.ts - a.ts),
    [checks]
  );

  const newestTs = timestamps[0]?.ts ?? 0;
  const oldestTs = timestamps[timestamps.length - 1]?.ts ?? 0;
  const spreadHours = (newestTs - oldestTs) / HOUR_MS;

  const availableRanges = useMemo(
    () =>
      checks.length === 0
        ? ["24h" as RangeKey]
        : RANGES.filter(
            (r) =>
              r.key === "24h" ||
              spreadHours >= r.hours * 0.6 ||
              r.hours <= Math.max(24, spreadHours)
          ).map((r) => r.key as RangeKey),
    [checks.length, spreadHours]
  );

  const [rangeKey, setRangeKey] = useState<RangeKey>("24h");
  const [siteId, setSiteId] = useState<string>("all");

  const range = RANGES.find((r) => r.key === rangeKey) ?? RANGES[0];

  const data = useMemo(() => {
    const now = newestTs;
    const cutoff = now - range.hours * HOUR_MS;

    const inRange = checks
      .filter((c) => toMs(c.checkedAt) >= cutoff)
      .sort((a, b) => toMs(a.checkedAt) - toMs(b.checkedAt));

    const sitesInRange = inRange
      .map((c) => c.siteId)
      .filter((id, i, arr) => arr.indexOf(id) === i);

    const visibleSiteIds =
      siteId === "all" ? sitesInRange : sitesInRange.includes(siteId) ? [siteId] : [];

    const statsChecks =
      siteId === "all" ? inRange : inRange.filter((c) => c.siteId === siteId);

    const stats = {
      values: statsChecks
        .map((c) => c.responseMs)
        .filter((v): v is number => v !== null),
      incidents: statsChecks.filter((c) => c.status !== "ok").length,
    };

    if (inRange.length === 0 || visibleSiteIds.length === 0) {
      return { rows: [], categories: [] as string[], statsAnn: null };
    }

    const bucketMs =
      Math.max(1, Math.ceil((now - cutoff) / BUCKET_TARGET / 1000)) * 1000;

    const checksBySite = new Map<string, Check[]>();
    for (const id of visibleSiteIds) {
      checksBySite.set(id, inRange.filter((c) => c.siteId === id));
    }

    const rows: Record<string, unknown>[] = [];
    const statsAnn: { last: number | null; avg: number; p50: number; p95: number; incidents: number } = {
      last: stats.values.length ? Math.round(stats.values[stats.values.length - 1]) : null,
      avg: stats.values.length
        ? Math.round(stats.values.reduce((a, b) => a + b, 0) / stats.values.length)
        : 0,
      p50: percentile(stats.values, 50),
      p95: percentile(stats.values, 95),
      incidents: stats.incidents,
    };

    const bucketStart = Math.floor(cutoff / bucketMs) * bucketMs;
    const bucketCount = Math.ceil((now - bucketStart) / bucketMs);

    const pointers = new Map<string, number>(
      visibleSiteIds.map((id) => [id, 0])
    );

    for (let b = 0; b < bucketCount; b++) {
      const start = bucketStart + b * bucketMs;
      const end = start + bucketMs;
      const row: Record<string, unknown> = {
        key: formatBucketLabel(new Date(start)),
        statuses: {},
      };
      for (const id of visibleSiteIds) {
        const list = checksBySite.get(id)!;
        const label = labelFor.get(id) ?? id;
        let lastSeen: Check | null = null;
        let i = pointers.get(id) ?? 0;
        while (i < list.length && toMs(list[i].checkedAt) < end) {
          lastSeen = list[i];
          i++;
        }
        pointers.set(id, i);
        if (lastSeen && toMs(lastSeen.checkedAt) >= start) {
          row[label] = lastSeen.responseMs;
          (row.statuses as Record<string, Check["status"]>)[label] = lastSeen.status;
        }
      }
      rows.push(row);
    }

    return {
      rows,
      categories: visibleSiteIds.map((id) => labelFor.get(id) ?? id),
      statsAnn,
    };
  }, [checks, range.hours, siteId, labelFor, newestTs]);

  const categories = data.categories;

  if (checks.length === 0) {
    return (
      <div className="mt-4 rounded-xl border border-dashed border-outline-variant/40 py-14 text-center text-sm text-on-surface-variant">
        Aún no hay datos de monitoreo
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-4">
      {/* Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Rango de tiempo"
            value={rangeKey}
            onChange={(e) => {
              const key = e.target.value as RangeKey;
              if (availableRanges.includes(key)) {
                setRangeKey(key);
              } else {
                setRangeKey("24h");
              }
            }}
            className="block rounded-lg border border-outline-variant/30 bg-surface p-2 text-sm text-on-surface focus:border-primary focus:ring-primary"
          >
            {RANGES.filter((r) => availableRanges.includes(r.key)).map((r) => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Sitio"
            value={siteId}
            onChange={(e) => setSiteId(e.target.value)}
            className="block rounded-lg border border-outline-variant/30 bg-surface p-2 text-sm text-on-surface focus:border-primary focus:ring-primary"
          >
            <option value="all">Todos los sitios</option>
            {sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.name ?? site.url}
              </option>
            ))}
          </select>
        </div>
        <span className="text-xs text-outline">
          Selecciona un sitio en la leyenda para aislarlo
        </span>
      </div>

      {/* Stats */}
      {data.statsAnn && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <StatBlock label="Último" value={formatMs(data.statsAnn.last)} />
          <StatBlock label="Promedio" value={formatMs(data.statsAnn.avg)} />
          <StatBlock label="Mediana (p50)" value={formatMs(data.statsAnn.p50)} />
          <StatBlock label="P95" value={formatMs(data.statsAnn.p95)} />
          <StatBlock
            label="Incidencias"
            value={String(data.statsAnn.incidents)}
            alert={data.statsAnn.incidents > 0}
          />
        </div>
      )}

      {/* Chart */}
      {data.rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-outline-variant/40 py-14 text-center text-sm text-on-surface-variant">
          Sin datos en el período seleccionado
        </div>
      ) : (
        <AreaChart
          className="mt-2 h-80 w-full"
          data={data.rows}
          index="key"
          categories={categories}
          colors={categories.map((label) => {
            const site = Array.from(labelFor.entries()).find(([, v]) => v === label);
            return site ? colorFor.get(site[0]) ?? "gray" : "gray";
          })}
          valueFormatter={(value) => `${Math.round(value)}`}
          yAxisLabel="ms"
          yAxisWidth={42}
          minValue={0}
          allowDecimals={false}
          curveType="monotone"
          connectNulls
          showGradient
          showGridLines
          showAnimation
          showLegend
          enableLegendSlider
          intervalType="preserveStartEnd"
          tickGap={16}
          noDataText="Sin datos en este período"
          onValueChange={(event) => {
            if (!event) {
              setSiteId("all");
              return;
            }
            if (event.eventType === "category") {
              const label = String(event.categoryClicked);
              const entry = Array.from(labelFor.entries()).find(([, v]) => v === label);
              if (entry) setSiteId(entry[0]);
            }
          }}
          customTooltip={TrendTooltip}
        />
      )}
    </div>
  );
}

function StatBlock({
  label,
  value,
  alert = false,
}: {
  label: string;
  value: string;
  alert?: boolean;
}) {
  return (
    <div className="rounded-lg border border-outline-variant/20 bg-surface-container-low px-3 py-2">
      <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-outline">
        {alert && (
          <span className="h-1.5 w-1.5 rounded-full bg-error"></span>
        )}
        {label}
      </div>
      <div className="text-base font-semibold text-on-surface">{value}</div>
    </div>
  );
}

function TrendTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="min-w-[180px] rounded-lg border border-outline-variant/30 bg-surface p-3 shadow-lg">
      <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-outline">
        {String(label)}
      </p>
      <div className="space-y-1.5">
        {payload.map((item, i) => {
          const name = String(item.name ?? "");
          const raw = item.payload as Record<string, unknown> | undefined;
          const statuses = (raw?.statuses ?? {}) as Record<string, string>;
          const status = statuses[name];
          return (
            <div key={i} className="flex items-center justify-between gap-4">
              <span className="flex min-w-0 items-center gap-1.5 text-xs text-on-surface-variant">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color ?? "#94a3b8" }}
                ></span>
                <span className="truncate">{name}</span>
                {status && (
                  <span
                    className={
                      "ml-1 rounded px-1 text-[9px] font-bold uppercase " +
                      (status === "ok"
                        ? "bg-emerald-500/15 text-emerald-600"
                        : status === "warning"
                          ? "bg-amber-500/15 text-amber-600"
                          : "bg-red-500/15 text-red-600")
                    }
                  >
                    {status === "ok" ? "OK" : status === "warning" ? "Lento" : "Caído"}
                  </span>
                )}
              </span>
              <span className="text-xs font-semibold text-on-surface">
                {formatMs(typeof item.value === "number" ? item.value : null)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}