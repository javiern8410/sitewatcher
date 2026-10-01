import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { softDeleteUserByClerkId } from "@/application/user-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE() {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const result = await softDeleteUserByClerkId(userId);
    return NextResponse.json(
      { ok: true, clerkBanPending: result.clerkBanPending },
      { status: result.clerkBanPending ? 202 : 200 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error del servidor";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}