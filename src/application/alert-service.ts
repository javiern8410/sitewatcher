import { getDb } from "@/infrastructure/db";
import { users, userSettings } from "@/infrastructure/db/schema";
import { and, eq, isNull } from "drizzle-orm";
import { createNotification } from "./notifications-service";
import { getLimitsForPlan, type PlanTier } from "@/domain/plans";
import { logExternalError, logExternalWarning } from "@/infrastructure/logging";
import type { Site, Check, CheckStatus } from "@/domain/types";

interface TransitionClassification {
  event: "site.up" | "site.down" | "site.slow";
  title: string;
}

function classifyTransition(
  previous: CheckStatus,
  current: CheckStatus
): TransitionClassification | null {
  if (previous === current) return null;
  if (current === "ok") return { event: "site.up", title: "recuperado" };
  if (current === "critical") return { event: "site.down", title: "caído" };
  return { event: "site.slow", title: "lento" };
}

function describe(current: Check): string {
  if (current.status === "critical") {
    return current.error
      ? `Dejó de responder: ${current.error}`
      : `Dejó de responder${current.statusCode ? ` (HTTP ${current.statusCode})` : ""}`;
  }
  if (current.status === "warning") {
    return `Respuesta lenta: ${current.responseMs} ms${current.statusCode ? ` (HTTP ${current.statusCode})` : ""}`;
  }
  return `Vuelve a estar disponible (${current.responseMs ?? "-"} ms)`;
}

export interface StateChangeInput {
  site: Site;
  previous: Check;
  current: Check;
}

/**
 * Detecta un cambio de estado (regresión o recuperación) y en consecuencia:
 *  - (#3) crea una notificación in-app tipo "alert" para el dueño del sitio.
 *  - (#2) dispara el webhook configurado si el plan lo permite (Premium).
 */
export async function notifyStateChange({
  site,
  previous,
  current,
}: StateChangeInput): Promise<void> {
  if (!site.userId) return;

  const transition = classifyTransition(previous.status, current.status);
  if (!transition) return;

  const db = getDb();
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, site.userId), isNull(users.deletedAt)))
    .limit(1);
  if (!user) return;

  const siteName = site.name ?? site.url;
  const title = `${siteName} ${transition.title}`;
  const body = describe(current);
  const link = `/dashboard/${site.id}`;

  await createNotification({
    userId: user.id,
    kind: "alert",
    title,
    body,
    link,
  });

  const limits = getLimitsForPlan(user.plan as PlanTier);
  if (!limits.hasWebhookAlerts) return;

  const [settings] = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, user.id))
    .limit(1);
  const webhookUrl = settings?.webhookUrl?.trim();
  if (!webhookUrl) return;

  await sendWebhook(webhookUrl, {
    event: transition.event,
    site: { id: site.id, url: site.url, name: site.name },
    status: current.status,
    statusCode: current.statusCode,
    responseMs: current.responseMs,
    error: current.error,
    previousStatus: previous.status,
    checkedAt: current.checkedAt.toISOString(),
  });
}

async function sendWebhook(url: string, payload: Record<string, unknown>): Promise<void> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "SiteWatcherBot/1.0 (+https://sitewatcher.app)",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      logExternalWarning("webhook", { url, status: res.status });
    }
  } catch (err) {
    logExternalError("webhook", { url }, err);
  } finally {
    clearTimeout(timeout);
  }
}