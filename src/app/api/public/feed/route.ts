import { NextResponse } from "next/server";
import { getPublicSites, getRecentPublicChecks } from "@/application/site-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const [sites, checks] = await Promise.all([
    getPublicSites(),
    getRecentPublicChecks(6),
  ]);

  return NextResponse.json(
    { sites, checks },
    {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    }
  );
}