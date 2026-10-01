import { getDb } from "@/infrastructure/db";
import { sites, audits } from "@/infrastructure/db/schema";
import { logExternalError } from "@/infrastructure/logging";
import { and, desc, eq, gt, isNull, or } from "drizzle-orm";

export interface AuditResult {
  performance: number | null;
  accessibility: number | null;
  bestPractices: number | null;
  seo: number | null;
  lcpMs: number | null;
  cls: number | null;
  inpMs: number | null;
  fcpMs: number | null;
  tbtMs: number | null;
  error: string | null;
}

interface PsAuditRef {
  id?: string;
  title?: string;
  displayValue?: string;
  numericValue?: number;
  numericUnit?: string;
  score?: number | null;
}

interface PsCategory {
  id?: string;
  score?: number | null;
  auditRefs?: PsAuditRef[];
}

interface PsLighthouseResult {
  categories?: Record<string, PsCategory>;
  audits?: Record<string, PsAuditRef>;
}

function roundScore(score: number | null | undefined): number | null {
  if (typeof score !== "number" || Number.isNaN(score)) return null;
  return Math.round(score);
}

function friendlyAuditError(status: number | null, raw: string): string {
  const text = raw.toLowerCase();
  if (status === 429 || text.includes("quota")) {
    return "Se alcanzó el límite diario de auditorías. Intenta de nuevo mañana.";
  }
  if (status === 403) {
    return "La auditoría no está disponible en este momento.";
  }
  if (status === 404) {
    return "No se pudo encontrar la página a auditar.";
  }
  if (status === 400) {
    return "No se pudo auditar la página: la URL no devuelve una respuesta válida.";
  }
  if (status !== null && status >= 500) {
    return "El servicio de auditoría está teniendo problemas. Intenta de nuevo más tarde.";
  }
  return "No se pudo completar la auditoría. Intenta nuevamente.";
}

function toMs(numericValue: number | null | undefined, unit: string | undefined): number | null {
  if (typeof numericValue !== "number" || Number.isNaN(numericValue)) return null;
  if (unit === "millisecond") return Math.round(numericValue);
  if (unit === "second") return Math.round(numericValue * 1000);
  return Math.round(numericValue);
}

export async function runAudit(
  siteId: string,
  url: string,
  strategy: "mobile" | "desktop" = "mobile"
): Promise<AuditResult> {
  const db = getDb();
  const apiKey = process.env.PAGESPEED_API_KEY;
  const queryUrl = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
  queryUrl.searchParams.set("url", url);
  queryUrl.searchParams.set("strategy", strategy);
  queryUrl.searchParams.set("category", "performance");
  queryUrl.searchParams.set("category", "accessibility");
  queryUrl.searchParams.set("category", "best-practices");
  queryUrl.searchParams.set("category", "seo");
  if (apiKey) queryUrl.searchParams.set("key", apiKey);

  let payload: PsLighthouseResult | null = null;
  let error: string | null = null;

  try {
    const res = await fetch(queryUrl.toString(), { cache: "no-store" });
    if (!res.ok) {
      const raw = await res.text();
      logExternalError("pagespeed", {
        siteId,
        url,
        status: res.status,
        response: raw.slice(0, 2000),
      });
      error = friendlyAuditError(res.status, raw);
    } else {
      payload = (await res.json()) as PsLighthouseResult;
    }
  } catch (err) {
    logExternalError("pagespeed", { siteId, url }, err);
    error = err instanceof Error ? "Problema de conexión con el servicio de auditoría." : "No se pudo completar la auditoría. Intenta nuevamente.";
  }

  if (error || !payload) {
    await db.insert(audits).values({ siteId, mobile: strategy === "mobile", error });
    return { performance: null, accessibility: null, bestPractices: null, seo: null, lcpMs: null, cls: null, inpMs: null, fcpMs: null, tbtMs: null, error };
  }

  const categories = payload.categories ?? {};
  const auditsMap = payload.audits ?? {};
  const audit = (id: string): PsAuditRef | undefined => auditsMap[id];

  const result: AuditResult = {
    performance: roundScore(categories.performance?.score),
    accessibility: roundScore(categories.accessibility?.score),
    bestPractices: roundScore(categories["best-practices"]?.score),
    seo: roundScore(categories.seo?.score),
    lcpMs: toMs(audit("largest-contentful-paint")?.numericValue, audit("largest-contentful-paint")?.numericUnit),
    cls: audit("cumulative-layout-shift")?.numericValue ?? null,
    inpMs: null,
    fcpMs: toMs(audit("first-contentful-paint")?.numericValue, audit("first-contentful-paint")?.numericUnit),
    tbtMs: toMs(audit("total-blocking-time")?.numericValue, audit("total-blocking-time")?.numericUnit),
    error: null,
  };

  if (audit("interaction-to-next-paint")) {
    result.inpMs = toMs(audit("interaction-to-next-paint")?.numericValue, audit("interaction-to-next-paint")?.numericUnit);
  }

  await db.insert(audits).values({
    siteId,
    mobile: strategy === "mobile",
    performance: result.performance,
    accessibility: result.accessibility,
    bestPractices: result.bestPractices,
    seo: result.seo,
    lcpMs: result.lcpMs,
    cls: result.cls !== null ? Math.round(result.cls * 1000) : null,
    inpMs: result.inpMs,
    fcpMs: result.fcpMs,
    tbtMs: result.tbtMs,
    error: null,
  });

  return result;
}

export async function getLatestAudit(siteId: string) {
  const db = getDb();
  const result = await db
    .select()
    .from(audits)
    .where(eq(audits.siteId, siteId))
    .orderBy(desc(audits.runAt))
    .limit(1);
  return result[0] ?? null;
}

export async function runAuditForSite(siteId: string): Promise<AuditResult> {
  const db = getDb();
  const now = new Date();
  const [site] = await db
    .select()
    .from(sites)
    .where(
      and(
        eq(sites.id, siteId),
        isNull(sites.deletedAt),
        or(isNull(sites.expiresAt), gt(sites.expiresAt, now))
      )
    )
    .limit(1);
  if (!site) throw new Error("Sitio no encontrado");
  return runAudit(siteId, site.url);
}
