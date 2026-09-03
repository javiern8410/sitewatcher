import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getSiteForViewer } from "@/application/site-service";
import { checkSslBySite, getLatestSsl } from "@/application/ssl-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = Promise<{ uuid: string }>;

export async function GET(_request: Request, { params }: { params: Params }) {
  const { uuid } = await params;
  const { userId } = await auth();
  const site = await getSiteForViewer(uuid, userId);
  if (!site) {
    return NextResponse.json({ error: "Sitio no encontrado" }, { status: 404 });
  }
  const latest = await getLatestSsl(uuid);
  return NextResponse.json(latest ?? { error: "Sin datos SSL" });
}

export async function POST(_request: Request, { params }: { params: Params }) {
  const { uuid } = await params;
  const { userId } = await auth();
  const site = await getSiteForViewer(uuid, userId);
  if (!site) {
    return NextResponse.json({ error: "Sitio no encontrado" }, { status: 404 });
  }

  try {
    const sslInfo = await checkSslBySite(uuid);
    return NextResponse.json(sslInfo);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error del servidor";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
