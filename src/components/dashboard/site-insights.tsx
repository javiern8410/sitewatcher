"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MaterialIcon } from "./material-icon";
import type { Audit, SslInfo } from "@/domain/types";

interface SiteInsightsProps {
  siteId: string;
  initialAudit: Audit | null;
  initialSsl: SslInfo | null;
}

function cwvTone(value: number | null, good: number, avg: number): string {
  if (value === null) return "text-on-surface-variant";
  if (value <= good) return "text-primary";
  if (value <= avg) return "text-tertiary";
  return "text-error";
}

function cwvNote(value: number | null, good: number, avg: number): string {
  if (value === null) return "Sin datos";
  if (value <= good) return "Bueno";
  if (value <= avg) return "A mejorar";
  return "Malo";
}

function friendlyAuditError(message: string): string {
  const lower = message.toLowerCase();
  if (message.startsWith("PageSpeed API") || lower.includes("quota") || lower.includes("project_number")) {
    return "Se alcanzó el límite diario de auditorías. Intenta de nuevo mañana.";
  }
  return message;
}

export default function SiteInsights({ siteId, initialAudit, initialSsl }: SiteInsightsProps) {
  const router = useRouter();
  const [audit, setAudit] = useState<Audit | null>(initialAudit);
  const [ssl, setSsl] = useState<SslInfo | null>(initialSsl);
  const [running, setRunning] = useState<"audit" | "ssl" | null>(null);
  const [auditError, setAuditError] = useState<string | null>(
    initialAudit?.error ? friendlyAuditError(initialAudit.error) : null
  );

  const cls = audit?.cls !== null && audit?.cls !== undefined ? audit.cls / 1000 : null;

  const runAudit = async () => {
    setRunning("audit");
    try {
      const res = await fetch(`/api/audits/${siteId}`, { method: "POST" });
      const json = await res.json();
      if (json.performance !== undefined || json.error) {
        setAudit(json as Audit);
        setAuditError(json.error ? friendlyAuditError(String(json.error)) : null);
      }
    } finally {
      setRunning(null);
    }
    router.refresh();
  };

  const runSsl = async () => {
    setRunning("ssl");
    try {
      const res = await fetch(`/api/ssl/${siteId}`, { method: "POST" });
      const json = await res.json();
      if (json.valid !== undefined || json.error) {
        setSsl(json as SslInfo);
      }
    } finally {
      setRunning(null);
    }
    router.refresh();
  };

  const formatSec = (ms: number | null): string => {
    if (ms === null) return "—";
    return `${(ms / 1000).toFixed(2)}s`;
  };

  return (
    <div className="space-y-6">
      {/* Core Web Vitals (Lighthouse) */}
      <div className="glass-panel rounded-xl p-6">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-on-surface">Core Web Vitals</h3>
            <p className="text-xs text-on-surface-variant/60">
              Auditoría Lighthouse (PageSpeed Insights)
            </p>
          </div>
          <button
            onClick={runAudit}
            disabled={running !== null}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary shadow-sm transition-colors hover:bg-primary-fixed-dim disabled:opacity-60"
          >
            <MaterialIcon name={running === "audit" ? "sync" : "speed"} className="text-sm" />
            {running === "audit" ? "Auditando…" : "Run Audit"}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Metric
            label="LCP"
            sub="Largest Contentful Paint"
            value={formatSec(audit?.lcpMs ?? null)}
            tone={cwvTone(audit?.lcpMs ?? null, 2500, 4000)}
            note={cwvNote(audit?.lcpMs ?? null, 2500, 4000)}
          />
          <Metric
            label="CLS"
            sub="Cumulative Layout Shift"
            value={cls !== null ? cls.toFixed(2) : "—"}
            tone={cwvTone(cls, 0.1, 0.25)}
            note={cwvNote(cls, 0.1, 0.25)}
          />
          <Metric
            label="INP"
            sub="Interaction to Next Paint"
            value={formatSec(audit?.inpMs ?? null)}
            tone={cwvTone(audit?.inpMs ?? null, 200, 500)}
            note={cwvNote(audit?.inpMs ?? null, 200, 500)}
          />
          <Metric
            label="TBT"
            sub="Total Blocking Time"
            value={formatSec(audit?.tbtMs ?? null)}
            tone={cwvTone(audit?.tbtMs ?? null, 200, 600)}
            note={cwvNote(audit?.tbtMs ?? null, 200, 600)}
          />
        </div>

        {audit?.performance !== null && audit?.performance !== undefined && (
          <div className="mt-5 flex items-center gap-4 border-t border-outline-variant/20 pt-4">
            <ScoreRing value={audit.performance} label="Performance" />
            <ScoreRing value={audit.accessibility} label="Accesibilidad" />
            <ScoreRing value={audit.bestPractices} label="Prácticas" />
            <ScoreRing value={audit.seo} label="SEO" />
            <p className="ml-auto text-xs text-on-surface-variant">
              {audit.runAt
                ? new Date(audit.runAt).toLocaleDateString("es-ES", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : ""}
            </p>
          </div>
        )}
        {auditError && (
          <p className="mt-3 flex items-center gap-2 text-xs text-error">
            <MaterialIcon name="error_outline" className="text-sm" />
            {auditError}
          </p>
        )}
      </div>

      {/* SSL Certificate */}
      <div className="glass-panel rounded-xl p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-on-surface">SSL Certificate</h3>
            <p className="text-xs text-on-surface-variant/60">
              Certificado TLS del dominio
            </p>
          </div>
          <button
            onClick={runSsl}
            disabled={running !== null}
            className="flex items-center gap-2 rounded-lg border border-outline-variant/40 px-4 py-2 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
          >
            <MaterialIcon name={running === "ssl" ? "sync" : "refresh"} className="text-sm" />
            {running === "ssl" ? "Comprobando…" : "Check SSL"}
          </button>
        </div>

        {ssl?.error ? (
          <p className="text-sm text-error">Error: {ssl.error}</p>
        ) : ssl ? (
          <div className="flex flex-wrap items-start gap-6">
            <div className="flex items-center gap-4">
              <div
                className={
                  "flex h-12 w-12 items-center justify-center rounded-full " +
                  (ssl.valid ? "bg-primary/10 text-primary" : "bg-error/10 text-error")
                }
              >
                <MaterialIcon name="lock" />
              </div>
              <div>
                <p className="text-sm font-bold text-on-surface">
                  {ssl.valid ? "Válido" : "Caducado / inválido"}
                </p>
                <p className="text-xs text-on-surface-variant">
                  {ssl.issuer ? `Emitido por ${ssl.issuer}` : "Emisor desconocido"}
                </p>
              </div>
            </div>

            {ssl.validTo && (
              <div className="min-w-[180px]">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-on-surface-variant">Expira</span>
                  <span
                    className={
                      ssl.daysLeft !== null && ssl.daysLeft <= 14
                        ? "font-bold text-error"
                        : "font-bold text-on-surface"
                    }
                  >
                    {ssl.daysLeft !== null ? `${ssl.daysLeft} días` : "—"}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container">
                  <div
                    className={
                      "h-full " +
                      (ssl.daysLeft !== null && ssl.daysLeft <= 14
                        ? "bg-error"
                        : ssl.daysLeft !== null && ssl.daysLeft <= 45
                          ? "bg-tertiary"
                          : "bg-primary")
                    }
                    style={{
                      width: `${ssl.daysLeft !== null ? Math.min(100, (ssl.daysLeft / 90) * 100) : 0}%`,
                    }}
                  />
                </div>
                <p className="mt-1 text-xs text-on-surface-variant">
                  hasta {new Date(ssl.validTo).toLocaleDateString("es-ES")}
                </p>
              </div>
            )}

            {ssl.validFrom && (
              <div className="text-xs text-on-surface-variant">
                <p>Desde: {new Date(ssl.validFrom).toLocaleDateString("es-ES")}</p>
                <p>
                  Verificado:{" "}
                  {new Date(ssl.checkAt).toLocaleDateString("es-ES", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-on-surface-variant">Sin datos SSL todavía.</p>
        )}
      </div>
    </div>
  );
}

function Metric({
  label,
  sub,
  value,
  tone,
  note,
}: {
  label: string;
  sub: string;
  value: string;
  tone: string;
  note: string;
}) {
  return (
    <div className="rounded-lg border border-outline-variant/20 p-4">
      <div className="mb-2 flex items-center justify-between">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
          {label}
        </h4>
        <span className={`text-[11px] font-semibold ${tone}`}>{note}</span>
      </div>
      <p className="mb-1 text-[28px] font-semibold tracking-[-0.01em] text-on-surface">
        {value}
      </p>
      <p className="text-[11px] text-on-surface-variant/60">{sub}</p>
    </div>
  );
}

function ScoreRing({ value, label }: { value: number | null; label: string }) {
  const tone =
    value === null
      ? "text-on-surface-variant"
      : value >= 90
        ? "text-primary"
        : value >= 50
          ? "text-tertiary"
          : "text-error";
  return (
    <div className="flex flex-col items-center">
      <div className={`text-lg font-bold ${tone}`}>
        {value !== null ? value : "—"}
      </div>
      <span className="text-[11px] text-on-surface-variant">{label}</span>
    </div>
  );
}
