import { NextResponse } from "next/server";
import { Webhook } from "svix";
import { headers } from "next/headers";
import type { WebhookEvent } from "@clerk/nextjs/server";
import {
  getOrCreateUser,
  isUserSoftDeletedByClerkId,
  softDeleteUserByClerkId,
} from "@/application/user-service";
import { ensureUserSettings } from "@/application/user-settings-service";
import { createWelcomeNotifications } from "@/application/notifications-service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const WEBHOOK_SECRET = process.env.CLERK_WEBHOOK_SECRET;

  if (!WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Webhook secret no configurado" }, { status: 500 });
  }

  const headerPayload = await headers();
  const svixId = headerPayload.get("svix-id");
  const svixTimestamp = headerPayload.get("svix-timestamp");
  const svixSignature = headerPayload.get("svix-signature");

  if (!svixId || !svixTimestamp || !svixSignature) {
    return NextResponse.json({ error: "Cabeceras svix faltantes" }, { status: 400 });
  }

  const payload = await request.text();

  let evt: WebhookEvent;
  try {
    const verified = new Webhook(WEBHOOK_SECRET).verify(payload, {
      "svix-id": svixId,
      "svix-timestamp": svixTimestamp,
      "svix-signature": svixSignature,
    }) as unknown;
    evt = verified as WebhookEvent;
  } catch {
    return NextResponse.json({ error: "Verificación fallida" }, { status: 400 });
  }

  try {
    switch (evt.type) {
      case "user.created":
      case "user.updated": {
        const { id } = evt.data;
        if (await isUserSoftDeletedByClerkId(id)) break;
        const email =
          evt.data.email_addresses?.[0]?.email_address ??
          evt.data.primary_email_address_id ??
          "";
        const user = await getOrCreateUser(id, email);
        await ensureUserSettings(user.id);
        if (evt.type === "user.created") {
          await createWelcomeNotifications(user.id);
        }
        break;
      }
      case "user.deleted": {
        const { id } = evt.data;
        if (id) await softDeleteUserByClerkId(id, false);
        break;
      }
      default:
        break;
    }

    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Error procesando webhook" }, { status: 500 });
  }
}
