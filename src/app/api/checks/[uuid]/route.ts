import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getSiteForViewer, getChecksByWindow } from "@/application/site-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_HOURS = 90 * 24;

type Params = Promise<{ uuid: string }>;

export async function GET(request: Request, { params }: { params: Params }) {
  const { uuid } = await params;
  const { userId } = await auth();
  const site = await getSiteForViewer(uuid, userId);
  if (!site) {
    return NextResponse.json({ error: "Sitio no encontrado" }, { status: 404 });
  }

  const hoursParam = new URL(request.url).searchParams.get("hours");
  const hours = Math.min(
    MAX_HOURS,
    Math.max(1, Number.parseInt(hoursParam ?? "24", 10) || 24)
  );

  const data = await getChecksByWindow(uuid, hours);
  return NextResponse.json(data);
}