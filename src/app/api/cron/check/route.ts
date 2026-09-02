import { NextResponse } from "next/server";
import { runChecks } from "@/application/monitor-service";
import { cleanupExpiredSites } from "@/application/site-service";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");

  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    await cleanupExpiredSites();
    const result = await runChecks();
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error ejecutando checks";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
