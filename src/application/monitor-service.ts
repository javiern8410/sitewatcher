import { getDb } from "@/infrastructure/db";
import { sites, checks } from "@/infrastructure/db/schema";
import { logExternalError, logExternalWarning } from "@/infrastructure/logging";
import { and, eq, desc, isNull, sql } from "drizzle-orm";
import { notifyStateChange } from "./alert-service";
import type { Check } from "@/domain/types";

interface ProbeResult {
  status: "ok" | "warning" | "critical";
  statusCode: number | null;
  responseMs: number | null;
  error: string | null;
}

async function probeSite(url: string): Promise<ProbeResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  const start = Date.now();
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "SiteWatcherBot/1.0 (+https://sitewatcher.app)",
        "Cache-Control": "no-cache",
      },
      cache: "no-store",
    });

    const responseMs = Date.now() - start;

    try {
      await res.arrayBuffer();
    } catch {
      // body read error is non-fatal
    }

    let status: "ok" | "warning" | "critical" = "ok";
    if (res.status >= 500) status = "critical";
    else if (res.status >= 400 || responseMs > 5000) status = "warning";

    if (res.status >= 400 || responseMs > 5000) {
      logExternalWarning("probe", {
        url,
        status: res.status,
        response_ms: responseMs,
      });
    }

    return {
      status,
      statusCode: res.status,
      responseMs,
      error: null,
    };
  } catch (err) {
    const responseMs = Date.now() - start;
    logExternalError("probe", { url }, err);
    return {
      status: "critical",
      statusCode: null,
      responseMs,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function runChecks() {
  const db = getDb();
  const now = new Date();

  const allSites = await db
    .select()
    .from(sites)
    .where(
      and(
        isNull(sites.deletedAt),
        sql`(${sites.expiresAt} IS NULL OR ${sites.expiresAt} > ${now})`,
        sql`(${sites.lastCheckedAt} IS NULL OR (${now} - ${sites.lastCheckedAt}) > (${sites.intervalMinutes} * interval '1 minute'))`
      )
    )
    .limit(100);

  const results = await Promise.allSettled(
    allSites.map(async (site) => {
      const result = await probeSite(site.url);

      const [latest] = (await db
        .select()
        .from(checks)
        .where(eq(checks.siteId, site.id))
        .orderBy(desc(checks.checkedAt))
        .limit(1)) as Check[];

      const changed = !latest || latest.status !== result.status;

      if (changed) {
        const [current] = (await db
          .insert(checks)
          .values({
            siteId: site.id,
            status: result.status,
            statusCode: result.statusCode,
            responseMs: result.responseMs,
            error: result.error,
            intervalMinutes: site.intervalMinutes,
          })
          .returning()) as Check[];

        if (latest) {
          await notifyStateChange({ site, previous: latest, current });
        }
      }

      await db
        .update(sites)
        .set({ lastCheckedAt: new Date(), lastResponseMs: result.responseMs })
        .where(and(eq(sites.id, site.id), isNull(sites.deletedAt)));

      return { siteId: site.id, ...result };
    })
  );

  const succeeded = results.filter((r) => r.status === "fulfilled").length;
  const failed = results.filter((r) => r.status === "rejected").length;

  return { total: allSites.length, succeeded, failed };
}

export async function checkSiteById(
  siteId: string,
  force = false
): Promise<{ ran: boolean; reason?: "not_found" | "not_due" }> {
  const db = getDb();
  const now = new Date();

  const [site] = await db
    .select()
    .from(sites)
    .where(and(eq(sites.id, siteId), isNull(sites.deletedAt)))
    .limit(1);
  if (!site) return { ran: false, reason: "not_found" };

  if (site.expiresAt && site.expiresAt <= now) {
    return { ran: false, reason: "not_due" };
  }

  const notDue =
    !force &&
    site.lastCheckedAt !== null &&
    now.getTime() - site.lastCheckedAt.getTime() < site.intervalMinutes * 60 * 1000;

  if (notDue) return { ran: false, reason: "not_due" };

  const result = await probeSite(site.url);

  const [latest] = (await db
    .select()
    .from(checks)
    .where(eq(checks.siteId, site.id))
    .orderBy(desc(checks.checkedAt))
    .limit(1)) as Check[];

  const changed = !latest || latest.status !== result.status;

  if (changed) {
    const [current] = (await db
      .insert(checks)
      .values({
        siteId: site.id,
        status: result.status,
        statusCode: result.statusCode,
        responseMs: result.responseMs,
        error: result.error,
        intervalMinutes: site.intervalMinutes,
      })
      .returning()) as Check[];

    if (latest) {
      await notifyStateChange({ site, previous: latest, current });
    }
  }

  await db
    .update(sites)
    .set({ lastCheckedAt: now, lastResponseMs: result.responseMs })
    .where(and(eq(sites.id, site.id), isNull(sites.deletedAt)));

  return { ran: true };
}
