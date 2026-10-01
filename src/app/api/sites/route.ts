import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { createSite, getSitesByUserId } from "@/application/site-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_PUBLIC_INTERVAL_MINUTES = 15;
const DEFAULT_USER_INTERVAL_MINUTES = 5;

export async function GET() {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const sites = await getSitesByUserId(userId);
  return NextResponse.json(sites);
}

export async function POST(request: Request) {
  try {
    const { userId } = await auth();
    const body = await request.json();
    const url = typeof body.url === "string" ? body.url.trim() : "";
    const name = typeof body.name === "string" ? body.name.trim() : null;
    const intervalMinutes =
      typeof body.intervalMinutes === "number" &&
      body.intervalMinutes >= 1 &&
      body.intervalMinutes <= 60
        ? body.intervalMinutes
        : userId
          ? DEFAULT_USER_INTERVAL_MINUTES
          : DEFAULT_PUBLIC_INTERVAL_MINUTES;

    if (!url) {
      return NextResponse.json({ error: "URL es requerida" }, { status: 400 });
    }

    let normalizedUrl = url;
    if (!/^https?:\/\//i.test(normalizedUrl)) {
      normalizedUrl = `https://${normalizedUrl}`;
    }

    let parsed: URL;
    try {
      parsed = new URL(normalizedUrl);
    } catch {
      return NextResponse.json({ error: "URL inválida" }, { status: 400 });
    }

    if (!["http:", "https:"].includes(parsed.protocol)) {
      return NextResponse.json({ error: "Solo se permiten URLs http(s)" }, { status: 400 });
    }

    const { site, created } = await createSite(
      parsed.toString(),
      name,
      userId ?? null,
      intervalMinutes
    );
    if (!userId && created) {
      await revalidatePath("/");
    }
    return NextResponse.json(
      { ...site, duplicate: !created },
      { status: created ? 201 : 200 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error del servidor";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
