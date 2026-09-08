import { getDb } from "@/infrastructure/db";
import { notifications } from "@/infrastructure/db/schema";
import { eq, inArray, isNull, desc, and } from "drizzle-orm";
import { getUserByClerkId } from "./user-service";

export interface NotificationItem {
  id: string;
  kind: "system" | "alert";
  title: string;
  body: string | null;
  link: string | null;
  readAt: Date | null;
  createdAt: Date;
}

export interface NotificationsResult {
  items: NotificationItem[];
  unreadCount: number;
}

export async function listNotifications(
  clerkId: string,
  limit = 50
): Promise<NotificationsResult> {
  const db = getDb();
  const user = await getUserByClerkId(clerkId);
  if (!user) return { items: [], unreadCount: 0 };

  // Broadcasts de sistema (userId null) + notificaciones propias
  const rows = await db
    .select({
      id: notifications.id,
      kind: notifications.kind,
      title: notifications.title,
      body: notifications.body,
      link: notifications.link,
      readAt: notifications.readAt,
      createdAt: notifications.createdAt,
    })
    .from(notifications)
    .where(eq(notifications.userId, user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(limit);

  const broadcasts = await db
    .select({
      id: notifications.id,
      kind: notifications.kind,
      title: notifications.title,
      body: notifications.body,
      link: notifications.link,
      readAt: notifications.readAt,
      createdAt: notifications.createdAt,
    })
    .from(notifications)
    .where(isNull(notifications.userId))
    .orderBy(desc(notifications.createdAt))
    .limit(20);

  const all = [...rows, ...broadcasts].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
  );

  const items = all.slice(0, limit).map((n) => ({
    id: n.id,
    kind: (n.kind === "alert" ? "alert" : "system") as "system" | "alert",
    title: n.title,
    body: n.body,
    link: n.link,
    readAt: n.readAt,
    createdAt: n.createdAt,
  }));

  const unreadCount = all.filter((n) => n.readAt === null).length;

  return { items, unreadCount };
}

export async function markNotificationsRead(
  clerkId: string,
  ids?: string[]
): Promise<void> {
  const db = getDb();
  const user = await getUserByClerkId(clerkId);
  if (!user) return;

  if (ids && ids.length > 0) {
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          inArray(notifications.id, ids),
          eq(notifications.userId, user.id)
        )
      );
  } else {
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(eq(notifications.userId, user.id));
  }
}

export async function createNotification(input: {
  userId?: string;
  kind?: "system" | "alert";
  title: string;
  body?: string | null;
  link?: string | null;
}): Promise<void> {
  const db = getDb();
  await db.insert(notifications).values({
    userId: input.userId ?? null,
    kind: input.kind ?? "system",
    title: input.title,
    body: input.body ?? null,
    link: input.link ?? null,
  });
}

export async function createWelcomeNotifications(userId: string): Promise<void> {
  const db = getDb();
  await db.insert(notifications).values([
    {
      userId,
      kind: "system",
      title: "Bienvenido a SiteHealth",
      body: "Ya puedes añadir tus primeros monitores y empezar a vigilar el uptime de tus sitios.",
      link: "/dashboard/new",
    },
    {
      userId,
      kind: "system",
      title: "Novedades v1.0",
      body: "Lanzamos panel de notificaciones, ajustes de perfil y gestión de planes.",
      link: "/dashboard",
    },
  ]);
}