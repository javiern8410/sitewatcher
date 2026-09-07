import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getSiteForViewer } from "@/application/site-service";
import { runAuditForSite, getLatestAudit } from "@/application/audit-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Params = Promise<{ uuid: string }>;

export async function GET(_request: Request, { params }: { params: Params }) {
  const { uuid } = await params;
  const { userId } = await auth();
  const site = await getSiteForViewer(uuid, userId);
  if (!site) {
    return NextResponse.json({ error: "Sitio no encontrado" }, { status: 404 });
  }
  const latest = await getLatestAudit(uuid);
  return NextResponse.json(latest ?? { error: "Sin auditoría" });
}

export async function POST(_request: Request, { params }: { params: Params }) {
  const { uuid } = await params;
  const { userId } = await auth();
  const site = await getSiteForViewer(uuid, userId);
  if (!site) {
    return NextResponse.json({ error: "Sitio no encontrado" }, { status: 404 });
  }

  try {
    const audit = await runAuditForSite(uuid);
    return NextResponse.json(audit);
  } catch (err) {
    void err;
    return NextResponse.json(
      { error: "Error interno al ejecutar la auditoría. Intenta nuevamente." },
      { status: 500 }
    );
  }
}
