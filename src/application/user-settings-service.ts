import { getDb } from "@/infrastructure/db";
import { userSettings, users } from "@/infrastructure/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { clerkClient } from "@clerk/nextjs/server";
import { getUserByClerkId, getOrCreateUser } from "./user-service";

export interface UserSettings {
  userId: string;
  timezone: string;
  locale: string;
  theme: string;
  emailAlerts: boolean;
  defaultHistoryDays: number;
  webhookUrl: string | null;
}

export type UserSettingsPatch = Partial<{
  timezone: string;
  locale: string;
  theme: string;
  emailAlerts: boolean;
  defaultHistoryDays: number;
  webhookUrl: string | null;
}>;

export async function getOrCreateUserSettings(
  clerkId: string
): Promise<UserSettings> {
  const db = getDb();
  let user = await getUserByClerkId(clerkId);
  if (!user) {
    // Auto-reparación solo para usuarios activos cuyo row falte por un error.
    const client = await clerkClient();
    const clerkUser = await client.users.getUser(clerkId);
    const email =
      clerkUser.primaryEmailAddress?.emailAddress ??
      clerkUser.emailAddresses?.[0]?.emailAddress ??
      "";
    user = await getOrCreateUser(clerkId, email);
  }

  const existing = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, user.id))
    .limit(1);
  if (existing.length > 0) return existing[0];

  const [created] = await db
    .insert(userSettings)
    .values({ userId: user.id })
    .returning();
  return created;
}

export async function updateUserSettings(
  clerkId: string,
  patch: UserSettingsPatch
): Promise<UserSettings> {
  const db = getDb();
  const current = await getOrCreateUserSettings(clerkId);

  const [updated] = await db
    .update(userSettings)
    .set({ ...patch, updatedAt: new Date() })
    .where(
      and(
        eq(userSettings.userId, current.userId),
        sql`EXISTS (
          SELECT 1 FROM ${users}
          WHERE ${users.id} = ${userSettings.userId}
            AND ${users.deletedAt} IS NULL
        )`
      )
    )
    .returning();
  if (!updated) throw new Error("No se pudieron actualizar los ajustes");
  return updated;
}

export async function ensureUserSettings(userId: string): Promise<void> {
  const db = getDb();
  const existing = await db
    .select({ userId: userSettings.userId })
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);
  if (existing.length > 0) return;
  await db.insert(userSettings).values({ userId });
}

export async function getUserSettingsUserId(clerkId: string): Promise<string> {
  const user = await getUserByClerkId(clerkId);
  if (!user) throw new Error("Usuario no encontrado");
  return user.id;
}