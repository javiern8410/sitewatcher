import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getSiteByUuid, getDashboardData } from "@/application/site-service";
import { getUserByClerkId } from "@/application/user-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ uuid: string }> }
) {
  const { uuid } = await params;

  const site = await getSiteByUuid(uuid);
  if (!site) {
    return NextResponse.json({ error: "Sitio no encontrado" }, { status: 404 });
  }

  // If site belongs to a user, require auth + ownership
  if (site.userId) {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    const user = await getUserByClerkId(userId);
    const isOwner = user && user.id === site.userId;
    if (!isOwner) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }
  }

  const data = await getDashboardData(uuid);
  return NextResponse.json(data);
}
