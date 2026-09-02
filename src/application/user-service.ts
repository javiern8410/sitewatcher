import { getDb } from "@/infrastructure/db";
import { users } from "@/infrastructure/db/schema";
import { eq } from "drizzle-orm";
import type { PlanTier } from "@/domain/plans";

export async function getOrCreateUser(clerkId: string, email: string) {
  const db = getDb();
  const existing = await db.select().from(users).where(eq(users.clerkId, clerkId)).limit(1);
  if (existing.length > 0) return existing[0];

  const [created] = await db
    .insert(users)
    .values({ clerkId, email, plan: "free" })
    .returning();
  return created;
}

export async function getUserByClerkId(clerkId: string) {
  const db = getDb();
  const result = await db.select().from(users).where(eq(users.clerkId, clerkId)).limit(1);
  return result[0] ?? null;
}

export async function updateUserPlan(clerkId: string, plan: PlanTier) {
  const db = getDb();
  const [updated] = await db
    .update(users)
    .set({ plan, updatedAt: new Date() })
    .where(eq(users.clerkId, clerkId))
    .returning();
  return updated;
}

export async function deleteUserByClerkId(clerkId: string) {
  const db = getDb();
  await db.delete(users).where(eq(users.clerkId, clerkId));
}
