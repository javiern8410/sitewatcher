import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { updateSite, deleteSite } from "@/application/site-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = Promise<{ uuid: string }>;

export async function PATCH(request: Request, { params }: { params: Params }) {
  const { uuid } = await params;
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const data: { name?: string | null; intervalMinutes?: number } = {};

    if (body.name !== undefined) {
      data.name = typeof body.name === "string" ? body.name.trim() : null;
    }
    if (body.intervalMinutes !== undefined) {
      if (
        typeof body.intervalMinutes !== "number" ||
        body.intervalMinutes < 1 ||
        body.intervalMinutes > 60
      ) {
        return NextResponse.json(
          { error: "Intervalo inválido (1-60 minutos)" },
          { status: 400 }
        );
      }
      data.intervalMinutes = body.intervalMinutes;
    }

    const site = await updateSite(uuid, userId, data);
    if (!site) {
      return NextResponse.json({ error: "Sitio no encontrado" }, { status: 404 });
    }
    return NextResponse.json(site);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error del servidor";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Params }) {
  const { uuid } = await params;
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const deleted = await deleteSite(uuid, userId);
    if (!deleted) {
      return NextResponse.json({ error: "Sitio no encontrado" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error del servidor";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
