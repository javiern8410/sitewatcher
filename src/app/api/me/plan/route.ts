import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { updateUserPlan } from "@/application/user-service";
import type { PlanTier } from "@/domain/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_PLANS: PlanTier[] = ["free", "pro", "premium"];

export async function PATCH(request: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const plan = body?.plan as string | undefined;
    if (!plan || !VALID_PLANS.includes(plan as PlanTier)) {
      return NextResponse.json({ error: "Plan inválido" }, { status: 400 });
    }

    const updated = await updateUserPlan(userId, plan as PlanTier);
    if (!updated) {
      return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
    }
    return NextResponse.json({ plan: updated.plan });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error del servidor";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}