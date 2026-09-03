import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getSiteForViewer } from "@/application/site-service";
import { refreshPreview } from "@/application/preview-service";
import { getUserByClerkId } from "@/application/user-service";
import { getLimitsForPlan, type PlanTier } from "@/domain/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = Promise<{ uuid: string }>;

function previewFields(site: {
  ogTitle: string | null;
  ogDescription: string | null;
  ogImage: string | null;
  favicon: string | null;
  previewUpdatedAt: Date | null;
}) {
  return {
    title: site.ogTitle,
    description: site.ogDescription,
    ogImage: site.ogImage,
    favicon: site.favicon,
    updatedAt: site.previewUpdatedAt,
  };
}

export async function GET(_request: Request, { params }: { params: Params }) {
  const { uuid } = await params;
  const { userId } = await auth();
  const site = await getSiteForViewer(uuid, userId);
  if (!site) {
    return NextResponse.json({ error: "Sitio no encontrado" }, { status: 404 });
  }
  return NextResponse.json(previewFields(site));
}

export async function POST(_request: Request, { params }: { params: Params }) {
  const { uuid } = await params;
  const { userId } = await auth();
  const site = await getSiteForViewer(uuid, userId);
  if (!site) {
    return NextResponse.json({ error: "Sitio no encontrado" }, { status: 404 });
  }

  const limits = await (async () => {
    if (!userId) return getLimitsForPlan(null);
    const user = await getUserByClerkId(userId);
    return getLimitsForPlan((user?.plan as PlanTier) ?? null);
  })();

  if (!limits.hasPreview) {
    return NextResponse.json(
      { error: "Tu plan no incluye previsualización de sitios" },
      { status: 403 }
    );
  }

  try {
    const meta = await refreshPreview(uuid);
    return NextResponse.json({ ...meta, updatedAt: new Date() });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error del servidor";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
