import { NextResponse } from "next/server";
import { runChecks } from "@/application/monitor-service";
import { cleanupExpiredSites } from "@/application/site-service";
import { retryPendingClerkBans } from "@/application/user-service";
import { authorizeCronRequest } from "@/lib/cron-auth";

export const runtime = "nodejs";
export const maxDuration = 60;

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
    await cleanupExpiredSites();
    const result = await runChecks();
    const revocations = await retryPendingClerkBans();
    return NextResponse.json({ ...result, revocations });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error ejecutando checks";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
