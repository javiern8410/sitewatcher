import { getDb } from "@/infrastructure/db";
import { sites, userSettings, users } from "@/infrastructure/db/schema";
import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import type { PlanTier } from "@/domain/plans";
import { clerkClient } from "@clerk/nextjs/server";
import { logExternalError } from "@/infrastructure/logging";

export async function getOrCreateUser(clerkId: string, email: string) {
  const db = getDb();
  const existing = await db.select().from(users).where(eq(users.clerkId, clerkId)).limit(1);
  if (existing.length > 0) {
    if (existing[0].deletedAt) throw new Error("La cuenta está desactivada");
    return existing[0];
  }

  const [created] = await db
    .insert(users)
    .values({ clerkId, email, plan: "free" })
    .returning();
  return created;
}

export async function getUserByClerkId(clerkId: string) {
  const db = getDb();
  const result = await db
    .select()
    .from(users)
    .where(and(eq(users.clerkId, clerkId), isNull(users.deletedAt)))
    .limit(1);
  return result[0] ?? null;
}

export async function getUserById(id: string) {
  const db = getDb();
  const result = await db
    .select()
    .from(users)
    .where(and(eq(users.id, id), isNull(users.deletedAt)))
    .limit(1);
  return result[0] ?? null;
}

export async function isUserSoftDeletedByClerkId(clerkId: string) {
  const db = getDb();
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.clerkId, clerkId), isNotNull(users.deletedAt)))
    .limit(1);
  return Boolean(user);
}

export async function updateUserPlan(clerkId: string, plan: PlanTier) {
  const db = getDb();
  const [updated] = await db
    .update(users)
    .set({ plan, updatedAt: new Date() })
    .where(and(eq(users.clerkId, clerkId), isNull(users.deletedAt)))
    .returning();
  return updated;
}

export async function softDeleteUserByClerkId(
  clerkId: string,
  revokeClerkAccount = true
): Promise<{ clerkBanPending: boolean }> {
  const db = getDb();

  await db.execute(sql`
    WITH tombstoned_user AS (
      UPDATE ${users}
      SET
        deleted_at = COALESCE(deleted_at, now()),
        clerk_ban_pending = ${revokeClerkAccount},
        updated_at = now()
      WHERE clerk_id = ${clerkId}
      RETURNING id
    ), tombstoned_sites AS (
      UPDATE ${sites}
      SET deleted_at = COALESCE(deleted_at, now())
      WHERE user_id IN (SELECT id FROM tombstoned_user)
        AND deleted_at IS NULL
      RETURNING id
    )
    UPDATE ${userSettings}
    SET email_alerts = false, webhook_url = NULL, updated_at = now()
    WHERE user_id IN (SELECT id FROM tombstoned_user)
  `);

  if (!revokeClerkAccount) return { clerkBanPending: false };

  try {
    const client = await clerkClient();
    await client.users.banUser(clerkId);
    await db
      .update(users)
      .set({ clerkBanPending: false, updatedAt: new Date() })
      .where(
        and(
          eq(users.clerkId, clerkId),
          isNotNull(users.deletedAt),
          eq(users.clerkBanPending, true)
        )
      );
    return { clerkBanPending: false };
  } catch (err) {
    logExternalError("clerk_ban", {}, err);
    return { clerkBanPending: true };
  }
}

export async function retryPendingClerkBans(limit = 25) {
  const db = getDb();
  const pendingUsers = await db
    .select({ clerkId: users.clerkId })
    .from(users)
    .where(and(isNotNull(users.deletedAt), eq(users.clerkBanPending, true)))
    .limit(limit);

  if (pendingUsers.length === 0) return { total: 0, succeeded: 0, failed: 0 };

  let client: Awaited<ReturnType<typeof clerkClient>>;
  try {
    client = await clerkClient();
  } catch (err) {
    logExternalError("clerk_ban_retry", {}, err);
    return { total: pendingUsers.length, succeeded: 0, failed: pendingUsers.length };
  }
  const results = await Promise.allSettled(
    pendingUsers.map(async ({ clerkId }) => {
      await client.users.banUser(clerkId);
      await db
        .update(users)
        .set({ clerkBanPending: false, updatedAt: new Date() })
        .where(
          and(
            eq(users.clerkId, clerkId),
            isNotNull(users.deletedAt),
            eq(users.clerkBanPending, true)
          )
        );
    })
  );

  for (const result of results) {
    if (result.status === "rejected") {
      logExternalError("clerk_ban_retry", {}, result.reason);
    }
  }

  const succeeded = results.filter((result) => result.status === "fulfilled").length;
  return { total: pendingUsers.length, succeeded, failed: pendingUsers.length - succeeded };
}
