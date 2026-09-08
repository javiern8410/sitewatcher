"use client";

import { useEffect, useState } from "react";
import type { Check } from "@/domain/types";
import { formatUptime } from "@/domain/utils";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const RANGES = [
  { key: "24h", label: "24 h", hours: 24 },
  { key: "7d", label: "7 días", hours: 168 },
  { key: "30d", label: "30 días", hours: 720 },
  { key: "90d", label: "90 días", hours: 2160 },
] as const;

type RangeKey = (typeof RANGES)[number]["key"];

interface UptimeHistoryPanelProps {
  siteId: string;
  initialChecks: Check[];
  maxHistoryDays?: number;
}

function filterChecks(checks: Check[], windowMs: number): Check[] {
  if (checks.length === 0) return [];
  const newest = new Date(checks[0].checkedAt).getTime();
  return checks.filter(
    (c) => newest - new Date(c.checkedAt).getTime() <= windowMs
  );
}

function computeUptime(checks: Check[]): number {
  if (checks.length === 0) return 100;
  const ok = checks.filter((c) => c.status === "ok").length;
  return (ok / checks.length) * 100;
}

function initialCovers(checks: Check[], windowMs: number): boolean {
  if (checks.length < 2) return false;
  const newest = new Date(checks[0].checkedAt).getTime();
  const oldest = new Date(checks[checks.length - 1].checkedAt).getTime();
  return newest - oldest + 60 * 60 * 1000 >= windowMs;
}

interface UptimeBucket {
  ok: number;
  total: number;
  time: number;
}

function computeUptimeBuckets(checks: Check[]): {
  buckets: UptimeBucket[];
  useHours: boolean;
} {
  const newest = new Date(checks[0].checkedAt).getTime();
  const oldest = new Date(checks[checks.length - 1].checkedAt).getTime();
  const spanMs = Math.max(DAY_MS, newest - oldest);

  const useHours = spanMs < 2 * DAY_MS;
  const bucketMs = useHours ? HOUR_MS : DAY_MS;
  const maxBuckets = useHours ? 48 : 30;
  const minBuckets = useHours ? 24 : 7;
  const numBuckets = Math.min(
    maxBuckets,
    Math.max(minBuckets, Math.ceil(spanMs / bucketMs))
  );

  const buckets: UptimeBucket[] = Array.from({ length: numBuckets }, (_, i) => ({
    ok: 0,
    total: 0,
    time: newest - i * bucketMs,
  }));

  for (const check of checks) {
    const checkTime = new Date(check.checkedAt).getTime();
    const age = newest - checkTime;
    const idx = Math.min(
      numBuckets - 1,
      Math.max(0, Math.floor(age / bucketMs))
    );
    buckets[idx].total++;
    if (check.status === "ok") buckets[idx].ok++;
  }

  buckets.reverse();
  return { buckets, useHours };
}

interface CachedRange {
  checks: Check[];
  uptime: number;
}

export function UptimeHistoryPanel({
  siteId,
  initialChecks,
  maxHistoryDays = 90,
}: UptimeHistoryPanelProps) {
  const [range, setRange] = useState<RangeKey>("24h");
  const [fetchedByRange, setFetchedByRange] = useState<Record<string, CachedRange>>({});
  const [erroredByRange, setErroredByRange] = useState<Record<string, string>>({});

  const availableRanges = RANGES.filter((r) => r.hours <= maxHistoryDays * HOUR_MS);
  const selected = availableRanges.find((r) => r.key === range) ?? availableRanges[0];
  const windowMs = selected.hours * HOUR_MS;
  const covered = initialCovers(initialChecks, windowMs);
  const cached = fetchedByRange[range];
  const error = erroredByRange[range] ?? null;
  const loading = !covered && !cached && !error;

  const checks = cached?.checks ?? filterChecks(initialChecks, windowMs);
  const uptime = cached?.uptime ?? computeUptime(filterChecks(initialChecks, windowMs));

  useEffect(() => {
    if (covered || cached || erroredByRange[range]) return;

    const sel = RANGES.find((r) => r.key === range);
    if (!sel) return;

    let cancelled = false;
    fetch(`/api/checks/${siteId}?hours=${sel.hours}`)
      .then((res) => res.json())
      .then((json) => {
        if (cancelled) return;
        const fetched = (json.checks ?? []) as Check[];
        setFetchedByRange((prev) => ({
          ...prev,
          [range]: {
            checks: fetched,
            uptime:
              typeof json.stats?.uptime === "number" ? json.stats.uptime : 100,
          },
        }));
      })
      .catch(() => {
        if (cancelled) return;
        setErroredByRange((prev) => ({
          ...prev,
          [range]: "No se pudo cargar el historial.",
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [range, siteId, initialChecks, covered, cached, erroredByRange]);

  return (
    <div className="glass-panel rounded-xl p-6">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h3 className="text-lg font-semibold text-on-surface">Uptime History</h3>
        <div className="flex items-center gap-4">
          <span className="text-sm font-bold text-primary">
            {formatUptime(uptime)}
          </span>
          <select
            value={range}
            onChange={(e) => setRange(e.target.value as RangeKey)}
            className="rounded-lg border border-outline-variant/30 bg-background px-3 py-2 text-sm text-on-surface focus:border-primary focus:ring-primary"
          >
            {availableRanges.map((r) => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="relative">
        <UptimeBars checks={checks} />
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center rounded-sm bg-background/40 text-sm text-on-surface-variant">
            Cargando…
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between text-[11px] text-on-surface-variant/70">
        <span className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm bg-[var(--color-primary-container)]" /> Online
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm bg-[var(--color-error-container)]" /> Caído
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm bg-surface-container-highest" /> Sin datos
          </span>
        </span>
        <span className="hidden sm:inline">
          basado en {checks.length} {checks.length === 1 ? "chequeo" : "chequeos"}
        </span>
      </div>

      {error && (
        <p className="mt-2 text-xs text-error">{error}</p>
      )}
    </div>
  );
}

function UptimeBars({ checks }: { checks: Check[] }) {
  if (checks.length === 0) {
    return (
      <div className="flex h-32 w-full items-center justify-center text-sm text-on-surface-variant">
        Sin datos de disponibilidad todavía
      </div>
    );
  }

  const { buckets, useHours } = computeUptimeBuckets(checks);

  return (
    <div className="flex h-32 w-full items-stretch gap-1">
      {buckets.map((bucket, i) => {
        const pct =
          bucket.total > 0 ? Math.round((bucket.ok / bucket.total) * 100) : null;
        const fillHeight = pct === null ? 0 : Math.max(pct, 4);
        const time = new Date(bucket.time);
        const label = useHours
          ? time.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })
          : time.toLocaleDateString("es-ES", { day: "2-digit", month: "short" });

        return (
          <div
            key={i}
            title={`${label}: ${pct === null ? "sin datos" : `${pct}% (${bucket.ok}/${bucket.total})`}`}
            className="relative flex-1 cursor-pointer overflow-hidden rounded-sm bg-surface-container/50 transition-colors hover:bg-surface-container/80"
          >
            <div
              className={
                "absolute inset-x-0 bottom-0 rounded-sm " +
                (pct === null
                  ? "bg-surface-container-highest"
                  : pct < 100
                    ? "chart-bar-down"
                    : "chart-bar-up")
              }
              style={{ height: `${fillHeight}%` }}
            />
          </div>
        );
      })}
    </div>
  );
}