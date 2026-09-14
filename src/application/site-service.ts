import { clerkClient } from "@clerk/nextjs/server";
import { getDb } from "@/infrastructure/db";
import { sites, checks } from "@/infrastructure/db/schema";
import {
  eq,
  desc,
  asc,
  and,
  gte,
  lte,
  ne,
  inArray,
  count as drizzleCount,
  avg as drizzleAvg,
  sql,
} from "drizzle-orm";
import type { SiteWithStats, DashboardData, Check, CheckStatus } from "@/domain/types";
import { getLimitsForPlan, historyDaysForPlan, GUEST_PLAN, type PlanTier } from "@/domain/plans";
import { getUserByClerkId, getUserById, getOrCreateUser } from "./user-service";

const RECENT_CHECKS_LIMIT = 1500;

const ttlCache = new Map<string, { expiresAt: number; value: unknown }>();

async function withTtlCache<T>(
  key: string,
  ttlMs: number,
  fn: () => Promise<T>
): Promise<T> {
  const hit = ttlCache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.value as T;
  const value = await fn();
  ttlCache.set(key, { expiresAt: Date.now() + ttlMs, value });
  return value;
}

const PUBLIC_FEED_TTL_MS = 30_000;

export function invalidatePublicFeedCache() {
  ttlCache.delete("public-sites");
  for (const key of ttlCache.keys()) {
    if (key.startsWith("public-checks-")) ttlCache.delete(key);
  }
}

export async function createSite(
  url: string,
  name: string | null,
  clerkId: string | null,
  intervalMinutes = 5
) {
  const db = getDb();
  let userId: string | null = null;
  let expiresAt: Date | null = null;

  if (clerkId) {
    let user = await getUserByClerkId(clerkId);
    if (!user) {
      const client = await clerkClient();
      const clerkUser = await client.users.getUser(clerkId);
      const email =
        clerkUser.primaryEmailAddress?.emailAddress ??
        clerkUser.emailAddresses?.[0]?.emailAddress ??
        "";
      user = await getOrCreateUser(clerkId, email);
    }
    userId = user.id;
    const limits = getLimitsForPlan(user.plan as PlanTier);
    intervalMinutes = Math.max(intervalMinutes, limits.checkIntervalMinutes);
    const siteCount = await db
      .select({ count: drizzleCount() })
      .from(sites)
      .where(eq(sites.userId, user.id));

    if (siteCount[0].count >= limits.maxSites) {
      throw new Error(`Plan ${user.plan} allows max ${limits.maxSites} sites`);
    }
  } else {
    const now = new Date();
    const [existing] = await db
      .select()
      .from(sites)
      .where(
        and(eq(sites.isPublic, true), eq(sites.url, url), gte(sites.expiresAt, now))
      )
      .limit(1);
    if (existing) {
      return { site: existing, created: false };
    }
    expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    intervalMinutes = Math.max(intervalMinutes, GUEST_PLAN.checkIntervalMinutes);
  }

  const [site] = await db
    .insert(sites)
    .values({
      url,
      name,
      userId,
      isPublic: !userId,
      intervalMinutes,
      expiresAt,
    })
    .returning();

  if (!userId) invalidatePublicFeedCache();

  return { site, created: true };
}

async function resolveOwnedSite(id: string, clerkId: string) {
  const db = getDb();
  const user = await getUserByClerkId(clerkId);
  if (!user) return null;
  const [site] = await db
    .select()
    .from(sites)
    .where(eq(sites.id, id))
    .limit(1);
  if (!site || site.userId !== user.id) return null;
  return site;
}

export async function getSiteForViewer(uuid: string, clerkId: string | null) {
  const site = await getSiteByUuid(uuid);
  if (!site) return null;
  if (site.isPublic) return site;
  if (!clerkId) return null;
  return resolveOwnedSite(uuid, clerkId);
}

export async function updateSite(
  id: string,
  clerkId: string,
  data: { name?: string | null; intervalMinutes?: number }
) {
  const db = getDb();
  const site = await resolveOwnedSite(id, clerkId);
  if (!site) return null;

  const [updated] = await db
    .update(sites)
    .set({
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.intervalMinutes !== undefined
        ? { intervalMinutes: data.intervalMinutes }
        : {}),
    })
    .where(eq(sites.id, id))
    .returning();

  return updated;
}

export async function deleteSite(id: string, clerkId: string) {
  const db = getDb();
  const site = await resolveOwnedSite(id, clerkId);
  if (!site) return false;

  await db.delete(sites).where(eq(sites.id, id));
  return true;
}

export async function getSitesByUserId(clerkId: string) {
  const db = getDb();
  const user = await getUserByClerkId(clerkId);
  if (!user) return [];

  const userSites = await db
    .select()
    .from(sites)
    .where(eq(sites.userId, user.id))
    .orderBy(desc(sites.createdAt));

  return Promise.all(
    userSites.map(async (site) => {
      const stats = await getSiteStats(site.id);
      return { ...site, ...stats };
    })
  );
}

export function getPublicSites(): Promise<SiteWithStats[]> {
  return withTtlCache("public-sites", PUBLIC_FEED_TTL_MS, async () => {
    const db = getDb();
    const publicSites = await db
      .select()
      .from(sites)
      .where(eq(sites.isPublic, true))
      .orderBy(desc(sites.createdAt))
      .limit(50);

    const seen = new Set<string>();
    const uniqueSites = publicSites.filter((site) => {
      const key = site.url.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return Promise.all(
      uniqueSites.map(async (site) => {
        const stats = await getSiteStats(site.id);
        return { ...site, ...stats } as SiteWithStats;
      })
    );
  });
}

export async function getSiteByUuid(uuid: string) {
  const db = getDb();
  const result = await db.select().from(sites).where(eq(sites.id, uuid)).limit(1);
  return result[0] ?? null;
}

export async function getSiteStats(siteId: string) {
  const db = getDb();
  const now = new Date();
  const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const siteChecks = (await db
    .select()
    .from(checks)
    .where(and(eq(checks.siteId, siteId), gte(checks.checkedAt, twentyFourHoursAgo)))
    .orderBy(desc(checks.checkedAt))) as Check[];

  if (siteChecks.length === 0) {
    return {
      uptime: 100,
      avgResponseMs: 0,
      lastCheck: null,
      totalChecks: 0,
      okChecks: 0,
    };
  }

  const okChecks = siteChecks.filter((c) => c.status === "ok").length;
  const uptime = (okChecks / siteChecks.length) * 100;
  const avgResponseMs =
    siteChecks.reduce((sum, c) => sum + (c.responseMs ?? 0), 0) / siteChecks.length;

  return {
    uptime,
    avgResponseMs: Math.round(avgResponseMs),
    lastCheck: siteChecks[0] ?? null,
    totalChecks: siteChecks.length,
    okChecks,
  };
}

export async function getDashboardData(uuid: string): Promise<DashboardData | null> {
  const site = await getSiteByUuid(uuid);
  if (!site) return null;

  const db = getDb();
  const now = new Date();
  const dayMs = 24 * 60 * 60 * 1000;

  const owner = site.userId ? await getUserById(site.userId) : null;
  const historyDays = historyDaysForPlan(owner ? (owner.plan as PlanTier) : null);
  const historyStart = new Date(now.getTime() - historyDays * dayMs);

  const [oldestCheck] = await db
    .select({ checkedAt: checks.checkedAt })
    .from(checks)
    .where(eq(checks.siteId, uuid))
    .orderBy(asc(checks.checkedAt))
    .limit(1);

  let windowStart = historyStart;
  if (oldestCheck?.checkedAt && oldestCheck.checkedAt > historyStart) {
    windowStart = oldestCheck.checkedAt;
  }

  const historyWhere = and(eq(checks.siteId, uuid), gte(checks.checkedAt, windowStart));

  const statusAgg = (await db
    .select({
      status: checks.status,
      total: drizzleCount(checks.id),
      nonNull: drizzleCount(checks.responseMs),
      avgMs: drizzleAvg(checks.responseMs),
    })
    .from(checks)
    .where(historyWhere)
    .groupBy(checks.status)) as unknown as Array<{
    status: string;
    total: number;
    nonNull: number;
    avgMs: number | null;
  }>;

  const totalChecks = statusAgg.reduce((sum, row) => sum + Number(row.total), 0);
  const statusCount = (status: string) =>
    statusAgg.find((row) => row.status === status)?.total ?? 0;
  const okChecks = statusCount("ok");
  const warningChecks = statusCount("warning");
  const criticalChecks = statusCount("critical");

  const sumResponseMs = statusAgg.reduce(
    (sum, row) => sum + (Number(row.avgMs) || 0) * Number(row.nonNull),
    0
  );
  const avgResponseMs = totalChecks > 0 ? Math.round(sumResponseMs / totalChecks) : 0;

  const siteChecks = (await db
    .select()
    .from(checks)
    .where(historyWhere)
    .orderBy(desc(checks.checkedAt))
    .limit(RECENT_CHECKS_LIMIT)) as Check[];

  return {
    site,
    checks: siteChecks,
    historyDays,
    stats: {
      uptime: totalChecks > 0 ? (okChecks / totalChecks) * 100 : 100,
      avgResponseMs,
      totalChecks,
      okChecks,
      warningChecks,
      criticalChecks,
    },
  };
}

export async function cleanupExpiredSites() {
  const db = getDb();
  const now = new Date();
  await db
    .delete(sites)
    .where(and(sql`${sites.expiresAt} IS NOT NULL`, sql`${sites.expiresAt} < ${now}`));
}

export async function getChecksByWindow(siteId: string, hours: number) {
  const db = getDb();
  const since = new Date(Date.now() - hours * 60 * 60 * 1000);

  const siteChecks = (await db
    .select()
    .from(checks)
    .where(and(eq(checks.siteId, siteId), gte(checks.checkedAt, since)))
    .orderBy(desc(checks.checkedAt))) as Check[];

  const totalChecks = siteChecks.length;
  const okChecks = siteChecks.filter((c) => c.status === "ok").length;

  return {
    checks: siteChecks,
    stats: {
      uptime: totalChecks > 0 ? (okChecks / totalChecks) * 100 : 100,
      totalChecks,
    },
  };
}

export interface PublicCheckFeed {
  id: string;
  url: string;
  status: CheckStatus;
  statusCode: number | null;
  responseMs: number | null;
  checkedAt: Date;
}

export function getRecentPublicChecks(limit = 6): Promise<PublicCheckFeed[]> {
  return withTtlCache(`public-checks-${limit}`, PUBLIC_FEED_TTL_MS, async () => {
    const db = getDb();
    const publicSites = await db
      .select({ id: sites.id, url: sites.url })
      .from(sites)
      .where(eq(sites.isPublic, true))
      .limit(30);
    if (publicSites.length === 0) return [];

    const siteIds = publicSites.map((s) => s.id);
    const rows = (await db
      .select()
      .from(checks)
      .where(inArray(checks.siteId, siteIds))
      .orderBy(desc(checks.checkedAt))
      .limit(limit)) as Check[];

    const urlById = new Map(publicSites.map((s) => [s.id, s.url]));
    return rows.map((c) => ({
      id: c.id,
      url: urlById.get(c.siteId) ?? "",
      status: c.status,
      statusCode: c.statusCode,
      responseMs: c.responseMs,
      checkedAt: c.checkedAt,
    }));
  });
}

export async function getRecentChecksByUser(
  clerkId: string,
  limit = 30
): Promise<Check[]> {
  const db = getDb();
  const user = await getUserByClerkId(clerkId);
  if (!user) return [];

  const userSites = await db
    .select()
    .from(sites)
    .where(eq(sites.userId, user.id));
  if (userSites.length === 0) return [];

  const siteIds = userSites.map((s) => s.id);
  return (await db
    .select()
    .from(checks)
    .where(inArray(checks.siteId, siteIds))
    .orderBy(desc(checks.checkedAt))
    .limit(limit)) as Check[];
}

export interface AlertFilter {
  siteId?: string;
  from?: Date;
  to?: Date;
  limit?: number;
}

export async function getAlertsByUser(
  clerkId: string,
  filter: AlertFilter = {}
): Promise<Check[]> {
  const db = getDb();
  const user = await getUserByClerkId(clerkId);
  if (!user) return [];

  const userSites = await db
    .select()
    .from(sites)
    .where(eq(sites.userId, user.id));
  if (userSites.length === 0) return [];

  const siteIds = filter.siteId
    ? userSites.filter((s) => s.id === filter.siteId).map((s) => s.id)
    : userSites.map((s) => s.id);
  if (siteIds.length === 0) return [];

  const conditions = [inArray(checks.siteId, siteIds), ne(checks.status, "ok")];
  const from =
    filter.from ??
    new Date(
      Date.now() - historyDaysForPlan(user.plan as PlanTier | null) * 24 * 60 * 60 * 1000
    );
  conditions.push(gte(checks.checkedAt, from));
  if (filter.to) conditions.push(lte(checks.checkedAt, filter.to));

  return (await db
    .select()
    .from(checks)
    .where(and(...conditions))
    .orderBy(desc(checks.checkedAt))
    .limit(filter.limit ?? 100)) as Check[];
}
