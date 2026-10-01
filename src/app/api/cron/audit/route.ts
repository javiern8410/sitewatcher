import { NextResponse } from "next/server";
import { refreshSslForAll } from "@/application/ssl-service";
import { refreshPreviewForAll } from "@/application/preview-service";
import { runAuditForSite } from "@/application/audit-service";
import { getDb } from "@/infrastructure/db";
import { sites, audits } from "@/infrastructure/db/schema";
import { and, isNull, sql } from "drizzle-orm";
import { authorizeCronRequest } from "@/lib/cron-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const AUDIT_BATCH_LIMIT = 3;

export async function GET(request: Request) {
  const authorization = authorizeCronRequest(
    process.env.CRON_SECRET,
    request.headers.get("authorization")
  );
  if (!authorization.authorized) {
    return NextResponse.json(
      { error: authorization.error },
      { status: authorization.status }
    );
  }

  try {
    const sslResult = await refreshSslForAll(12);
    const previewResult = await refreshPreviewForAll(168);

    const db = getDb();
    const dueSites = await db
      .select({ id: sites.id, url: sites.url })
      .from(sites)
      .where(
        and(
          isNull(sites.deletedAt),
          sql`(${sites.expiresAt} IS NULL OR ${sites.expiresAt} > now())`,
          sql`NOT EXISTS (
            SELECT 1 FROM ${audits} a
            WHERE a.site_id = ${sites.id} AND a.run_at > now() - interval '24 hours'
          )`
        )
      )
      .limit(AUDIT_BATCH_LIMIT);

    const auditResults = [];
    for (const site of dueSites) {
      try {
        const result = await runAuditForSite(site.id);
        auditResults.push({ siteId: site.id, error: result.error ?? null });
      } catch (err) {
        auditResults.push({
          siteId: site.id,
          error: err instanceof Error ? err.message : "Error corriendo audit",
        });
      }
    }

    const auditsSucceeded =
      auditResults.filter((r) => !r.error).length;
    const auditsFailed = auditResults.length - auditsSucceeded;

    return NextResponse.json({
      ssl: sslResult,
      previews: previewResult,
      auditsPending: dueSites.length,
      audits: {
        attempted: auditResults.length,
        succeeded: auditsSucceeded,
        failed: auditsFailed,
        details: auditResults,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error ejecutando audit";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
