import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import {
  getOrCreateUserSettings,
  updateUserSettings,
} from "@/application/user-settings-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const settings = await getOrCreateUserSettings(userId);
    return NextResponse.json(settings);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error del servidor";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const patch: Record<string, unknown> = {};

    if (typeof body.timezone === "string") patch.timezone = body.timezone;
    if (typeof body.locale === "string") patch.locale = body.locale;
    if (typeof body.theme === "string") {
      if (body.theme !== "light" && body.theme !== "dark") {
        return NextResponse.json({ error: "Tema inválido" }, { status: 400 });
      }
      patch.theme = body.theme;
    }
    if (typeof body.emailAlerts === "boolean") patch.emailAlerts = body.emailAlerts;
    if (typeof body.defaultHistoryDays === "number") {
      if (body.defaultHistoryDays < 1 || body.defaultHistoryDays > 90) {
        return NextResponse.json(
          { error: "Días de historial inválidos (1-90)" },
          { status: 400 }
        );
      }
      patch.defaultHistoryDays = body.defaultHistoryDays;
    }
    if (typeof body.webhookUrl === "string") {
      patch.webhookUrl = body.webhookUrl.trim() || null;
    }

    const updated = await updateUserSettings(userId, patch);
    return NextResponse.json(updated);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error del servidor";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}