import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getSiteForViewer, getChecksByWindow } from "@/application/site-service";
import { checkSiteById } from "@/application/monitor-service";
import { getUserById } from "@/application/user-service";
import { historyDaysForPlan, type PlanTier } from "@/domain/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = Promise<{ uuid: string }>;

function toCsv(rows: { checkedAt: Date; status: string; statusCode: number | null; responseMs: number | null; error: string | null }[]): string {
  const esc = (v: string | number | null): string => {
    const s = v === null ? "" : String(v);
    return `"${s.replaceAll('"', '""')}"`;
  };

  const header = ["fecha", "estado", "codigo_http", "tiempo_ms", "error"];
  const lines = rows.map((r) =>
    [
      new Date(r.checkedAt).toISOString(),
      r.status,
      r.statusCode,
      r.responseMs,
      r.error,
    ].map(esc).join(",")
  );

  return "\uFEFF" + [header.join(","), ...lines].join("\n");
}

export async function GET(request: Request, { params }: { params: Params }) {
  const { uuid } = await params;
  const { userId } = await auth();
  const site = await getSiteForViewer(uuid, userId);
  if (!site) {
    return NextResponse.json({ error: "Sitio no encontrado" }, { status: 404 });
  }

  const url = new URL(request.url);
  const hoursParam = url.searchParams.get("hours");
  const owner = site.userId ? await getUserById(site.userId) : null;
  const maxHours = historyDaysForPlan(owner ? (owner.plan as PlanTier) : null) * 24;
  const hours = Math.min(
    maxHours,
    Math.max(1, Number.parseInt(hoursParam ?? "24", 10) || 24)
  );

  if (url.searchParams.get("export") === "csv") {
    const { checks } = await getChecksByWindow(uuid, hours);
    const csv = toCsv(checks);
    const slug = (site.name ?? site.url).replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 40);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="reporte-${slug || "sitio"}.csv"`,
      },
    });
  }

  const data = await getChecksByWindow(uuid, hours);
  return NextResponse.json(data);
}

export async function POST(_request: Request, { params }: { params: Params }) {
  const { uuid } = await params;
  const { userId } = await auth();
  const site = await getSiteForViewer(uuid, userId);
  if (!site) {
    return NextResponse.json({ error: "Sitio no encontrado" }, { status: 404 });
  }

  try {
    const result = await checkSiteById(uuid, true);
    if (!result.ran && result.reason === "not_found") {
      return NextResponse.json({ error: "Sitio no encontrado" }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (err) {
    void err;
    return NextResponse.json(
      { error: "Error al comprobar el sitio." },
      { status: 500 }
    );
  }
}