import { NextResponse } from "next/server";
import { refreshSslForAll } from "@/application/ssl-service";
import { refreshPreviewForAll } from "@/application/preview-service";
import { getDb } from "@/infrastructure/db";
import { sites, audits } from "@/infrastructure/db/schema";
import { sql } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const sslResult = await refreshSslForAll(12);
    const previewResult = await refreshPreviewForAll(168);

    const db = getDb();
    const dueSites = await db
      .select({ id: sites.id, url: sites.url })
      .from(sites)
      .where(
        sql`NOT EXISTS (
          SELECT 1 FROM ${audits} a
          WHERE a.site_id = ${sites.id} AND a.run_at > now() - interval '24 hours'
        )`
      )
      .limit(5);

    return NextResponse.json({
      ssl: sslResult,
      previews: previewResult,
      auditsPending: dueSites.length,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error ejecutando audit";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
