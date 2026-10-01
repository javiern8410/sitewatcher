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
  lt,
  ne,
  inArray,
  isNull,
  count as drizzleCount,
  sql,
} from "drizzle-orm";
import type { Site, SiteWithStats, DashboardData, Check, CheckStatus } from "@/domain/types";
import { getLimitsForPlan, historyDaysForPlan, GUEST_PLAN, type PlanTier } from "@/domain/plans";
import { getUserByClerkId, getUserById, getOrCreateUser } from "./user-service";

const RECENT_CHECKS_LIMIT = 1500;
const MS_DAY = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const MAX_EXPANDED_PROBES = 150_000;

interface ExpansionSet {
  anchor: Check | null;
  rows: Check[];
}

export interface ExpandedProbe {
  id: string;
  siteId: string;
  status: CheckStatus;
  statusCode: number | null;
  responseMs: number | null;
  error: string | null;
  checkedAt: Date;
}

/** Trae las transiciones dentro de la ventana y el último registro anterior a `from` (ancla). */
async function fetchExpansionSets(
  siteIds: string[],
  from: Date,
  to: Date
): Promise<Map<string, ExpansionSet>> {
  const sets = new Map<string, ExpansionSet>();
  if (siteIds.length === 0) return sets;

  const db = getDb();
  const windowRows = (await db
    .select()
    .from(checks)
    .where(
      and(inArray(checks.siteId, siteIds), gte(checks.checkedAt, from), lte(checks.checkedAt, to))
    )
    .orderBy(asc(checks.checkedAt))) as Check[];

  const bySite = new Map<string, Check[]>();
  for (const row of windowRows) {
    const list = bySite.get(row.siteId);
    if (list) list.push(row);
    else bySite.set(row.siteId, [row]);
  }

  const anchors = await Promise.all(
    siteIds.map(async (siteId) => {
      const [row] = (await db
        .select()
        .from(checks)
        .where(and(eq(checks.siteId, siteId), lt(checks.checkedAt, from)))
        .orderBy(desc(checks.checkedAt))
        .limit(1)) as Check[];
      return row ?? null;
    })
  );

  siteIds.forEach((siteId, i) => {
    sets.set(siteId, { anchor: anchors[i], rows: bySite.get(siteId) ?? [] });
  });

  return sets;
}

/** Expande transiciones a probes por intervalo, manteniendo cada estado hasta el siguiente cambio. */
function expandSiteProbes(
  expansion: ExpansionSet,
  site: Pick<Site, "intervalMinutes">,
  from: Date,
  to: Date
): ExpandedProbe[] {
  const { anchor, rows } = expansion;
  if (rows.length === 0 && !anchor) return [];

  const interval = Math.max(
    1,
    (rows[0]?.intervalMinutes ?? anchor?.intervalMinutes ?? site.intervalMinutes) || 1
  );
  const stepMs = interval * 60 * 1000;
  const toMs = to.getTime();

  const probes: ExpandedProbe[] = [];
  const makeProbe = (t: number, base: Check): ExpandedProbe => ({
    id: `${base.id}-${t}`,
    siteId: base.siteId,
    status: base.status,
    statusCode: base.statusCode,
    responseMs: base.responseMs,
    error: base.error,
    checkedAt: new Date(t),
  });

  // Segmento inicial: estado del ancla hasta el primer cambio registrado.
  if (anchor) {
    const headEnd = rows.length > 0 ? rows[0].checkedAt.getTime() : toMs;
    let t = from.getTime();
    while (t < headEnd) {
      probes.push(makeProbe(t, anchor));
      t += stepMs;
      if (probes.length >= MAX_EXPANDED_PROBES) return probes;
    }
  }

  // Segmentos intermedios/final: cada transición mantiene su estado hasta la siguiente.
  for (let i = 0; i < rows.length; i++) {
    const cur = rows[i];
    const segEnd = i + 1 < rows.length ? rows[i + 1].checkedAt.getTime() : toMs;
    let t = cur.checkedAt.getTime();
    while (t < segEnd) {
      probes.push(makeProbe(t, cur));
      t += stepMs;
      if (probes.length >= MAX_EXPANDED_PROBES) return probes;
    }
  }

  return probes;
}

function lastCheckOf(expansion: ExpansionSet): Check | null {
  const { anchor, rows } = expansion;
  return rows[rows.length - 1] ?? anchor ?? null;
}

function computeSiteStats(expansion: ExpansionSet, probes: ExpandedProbe[]) {
  const totalChecks = probes.length;

  if (totalChecks === 0) {
    return {
      uptime: 100,
      avgResponseMs: 0,
      lastCheck: lastCheckOf(expansion),
      totalChecks: 0,
      okChecks: 0,
    };
  }

  const okChecks = probes.reduce((sum, p) => sum + (p.status === "ok" ? 1 : 0), 0);
  const uptime = (okChecks / totalChecks) * 100;

  const { anchor, rows } = expansion;
  const avgSource = rows.length > 0 ? rows : anchor ? [anchor] : [];
  const avgResponseMs =
    avgSource.length > 0
      ? Math.round(
          avgSource.reduce((sum, c) => sum + (c.responseMs ?? 0), 0) / avgSource.length
        )
      : 0;

  return {
    uptime,
    avgResponseMs,
    lastCheck: lastCheckOf(expansion),
    totalChecks,
    okChecks,
  };
}

function computeDashboardStats(expansion: ExpansionSet, probes: ExpandedProbe[]) {
  const base = computeSiteStats(expansion, probes);
  const warningChecks = probes.reduce((sum, p) => sum + (p.status === "warning" ? 1 : 0), 0);
  const criticalChecks = probes.reduce((sum, p) => sum + (p.status === "critical" ? 1 : 0), 0);
  return { ...base, warningChecks, criticalChecks };
}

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
      .where(and(eq(sites.userId, user.id), isNull(sites.deletedAt)));

    if (siteCount[0].count >= limits.maxSites) {
      throw new Error(`Plan ${user.plan} allows max ${limits.maxSites} sites`);
    }
  } else {
    const now = new Date();
    const [existing] = await db
      .select()
      .from(sites)
      .where(
        and(
          eq(sites.isPublic, true),
          eq(sites.url, url),
          isNull(sites.deletedAt),
          gte(sites.expiresAt, now)
        )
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
    .where(and(eq(sites.id, id), isNull(sites.deletedAt)))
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
    .where(and(eq(sites.id, id), isNull(sites.deletedAt)))
    .returning();

  return updated;
}

export async function deleteSite(id: string, clerkId: string) {
  const db = getDb();
  const site = await resolveOwnedSite(id, clerkId);
  if (!site?.userId) return false;

  const [archived] = await db
    .update(sites)
    .set({ deletedAt: new Date() })
    .where(
      and(
        eq(sites.id, id),
        eq(sites.userId, site.userId),
        isNull(sites.deletedAt)
      )
    )
    .returning({ id: sites.id });

  if (archived) invalidatePublicFeedCache();
  return Boolean(archived);
}

export async function getSitesByUserId(clerkId: string) {
  const db = getDb();
  const user = await getUserByClerkId(clerkId);
  if (!user) return [];

  const userSites = await db
    .select()
    .from(sites)
    .where(and(eq(sites.userId, user.id), isNull(sites.deletedAt)))
    .orderBy(desc(sites.createdAt));

  const now = new Date();
  const from = new Date(now.getTime() - MS_DAY);
  const expansions = await fetchExpansionSets(
    userSites.map((s) => s.id),
    from,
    now
  );

  return userSites.map((site) => {
    const expansion = expansions.get(site.id)!;
    const probes = expandSiteProbes(expansion, site, from, now);
    return { ...site, ...computeSiteStats(expansion, probes) } as SiteWithStats;
  });
}

export function getPublicSites(): Promise<SiteWithStats[]> {
  return withTtlCache("public-sites", PUBLIC_FEED_TTL_MS, async () => {
    const db = getDb();
    const now = new Date();
    const publicSites = await db
      .select()
      .from(sites)
      .where(
        and(
          eq(sites.isPublic, true),
          isNull(sites.deletedAt),
          sql`(${sites.expiresAt} IS NULL OR ${sites.expiresAt} > ${now})`
        )
      )
      .orderBy(desc(sites.createdAt))
      .limit(50);

    const seen = new Set<string>();
    const uniqueSites = publicSites.filter((site) => {
      const key = site.url.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const from = new Date(now.getTime() - MS_DAY);
    const expansions = await fetchExpansionSets(
      uniqueSites.map((s) => s.id),
      from,
      now
    );

    return uniqueSites.map((site) => {
      const expansion = expansions.get(site.id)!;
      const probes = expandSiteProbes(expansion, site, from, now);
      return { ...site, ...computeSiteStats(expansion, probes) } as SiteWithStats;
    });
  }).then((publicSites) => {
    const now = Date.now();
    return publicSites.filter(
      (site) => !site.expiresAt || site.expiresAt.getTime() > now
    );
  });
}

export async function getSiteByUuid(uuid: string) {
  const db = getDb();
  const now = new Date();
  const result = await db
    .select()
    .from(sites)
    .where(
      and(
        eq(sites.id, uuid),
        isNull(sites.deletedAt),
        sql`(${sites.expiresAt} IS NULL OR ${sites.expiresAt} > ${now})`
      )
    )
    .limit(1);
  return result[0] ?? null;
}

export async function getSiteStats(siteId: string) {
  const site = await getSiteByUuid(siteId);
  if (!site) {
    return {
      uptime: 100,
      avgResponseMs: 0,
      lastCheck: null,
      totalChecks: 0,
      okChecks: 0,
    };
  }

  const now = new Date();
  const from = new Date(now.getTime() - MS_DAY);
  const expansion = (await fetchExpansionSets([siteId], from, now)).get(siteId)!;
  const probes = expandSiteProbes(expansion, site, from, now);
  return computeSiteStats(expansion, probes);
}

export async function getDashboardData(uuid: string): Promise<DashboardData | null> {
  const site = await getSiteByUuid(uuid);
  if (!site) return null;

  const db = getDb();
  const now = new Date();

  const owner = site.userId ? await getUserById(site.userId) : null;
  const historyDays = historyDaysForPlan(owner ? (owner.plan as PlanTier) : null);
  const historyStart = new Date(now.getTime() - historyDays * MS_DAY);

  const [oldestCheck] = await db
    .select({ checkedAt: checks.checkedAt })
    .from(checks)
    .where(eq(checks.siteId, uuid))
    .orderBy(asc(checks.checkedAt))
    .limit(1);

  const windowStart =
    oldestCheck?.checkedAt && oldestCheck.checkedAt > historyStart
      ? oldestCheck.checkedAt
      : historyStart;

  const expansion = (await fetchExpansionSets([uuid], windowStart, now)).get(uuid)!;
  const probes = expandSiteProbes(expansion, site, windowStart, now);
  const stats = computeDashboardStats(expansion, probes);

  const checksList = [...probes]
    .sort((a, b) => b.checkedAt.getTime() - a.checkedAt.getTime())
    .slice(0, RECENT_CHECKS_LIMIT);

  return {
    site,
    checks: checksList,
    historyDays,
    stats,
  };
}

export async function cleanupExpiredSites() {
  const db = getDb();
  const now = new Date();
  const archived = await db
    .update(sites)
    .set({ deletedAt: now })
    .where(
      and(
        isNull(sites.deletedAt),
        sql`${sites.expiresAt} IS NOT NULL`,
        lte(sites.expiresAt, now)
      )
    )
    .returning({ id: sites.id });

  if (archived.length > 0) invalidatePublicFeedCache();
  return { archived: archived.length };
}

export async function getChecksByWindow(siteId: string, hours: number) {
  const site = await getSiteByUuid(siteId);
  const now = new Date();
  const since = new Date(now.getTime() - hours * HOUR_MS);

  if (!site) {
    return { checks: [], stats: { uptime: 100, totalChecks: 0, okChecks: 0 } };
  }

  const expansion = (await fetchExpansionSets([siteId], since, now)).get(siteId)!;
  const probes = expandSiteProbes(expansion, site, since, now);
  const stats = computeSiteStats(expansion, probes);

  return {
    checks: [...probes].sort((a, b) => b.checkedAt.getTime() - a.checkedAt.getTime()),
    stats: {
      uptime: stats.uptime,
      totalChecks: stats.totalChecks,
      okChecks: stats.okChecks,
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

interface CachedPublicCheckFeed extends PublicCheckFeed {
  expiresAt: Date | null;
}

export function getRecentPublicChecks(limit = 6): Promise<PublicCheckFeed[]> {
  return withTtlCache<CachedPublicCheckFeed[]>(
    `public-checks-${limit}`,
    PUBLIC_FEED_TTL_MS,
    async () => {
      const db = getDb();
      const now = new Date();
      const publicSites = await db
        .select({ id: sites.id, url: sites.url, expiresAt: sites.expiresAt })
        .from(sites)
        .where(
          and(
            eq(sites.isPublic, true),
            isNull(sites.deletedAt),
            sql`(${sites.expiresAt} IS NULL OR ${sites.expiresAt} > ${now})`
          )
        )
        .limit(30);
      if (publicSites.length === 0) return [];

      const siteIds = publicSites.map((s) => s.id);
      const siteById = new Map(publicSites.map((site) => [site.id, site]));
      const rows = (await db
        .select()
        .from(checks)
        .where(inArray(checks.siteId, siteIds))
        .orderBy(desc(checks.checkedAt))
        .limit(limit)) as Check[];

      return rows.flatMap((check) => {
        const site = siteById.get(check.siteId);
        if (!site) return [];
        return [
          {
            id: check.id,
            url: site.url,
            status: check.status as CheckStatus,
            statusCode: check.statusCode,
            responseMs: check.responseMs,
            checkedAt: check.checkedAt,
            expiresAt: site.expiresAt,
          },
        ];
      });
    }
  ).then((checks) => {
    const now = Date.now();
    return checks
      .filter((check) => !check.expiresAt || check.expiresAt.getTime() > now)
      .map(({ expiresAt: _expiresAt, ...check }) => check);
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
    .where(and(eq(sites.userId, user.id), isNull(sites.deletedAt)));
  if (userSites.length === 0) return [];

  const days = historyDaysForPlan(user.plan as PlanTier | null);
  const now = new Date();
  const from = new Date(now.getTime() - days * MS_DAY);
  const expansions = await fetchExpansionSets(
    userSites.map((s) => s.id),
    from,
    now
  );

  const all: ExpandedProbe[] = [];
  for (const site of userSites) {
    const expansion = expansions.get(site.id)!;
    all.push(...expandSiteProbes(expansion, site, from, now));
  }
  all.sort((a, b) => b.checkedAt.getTime() - a.checkedAt.getTime());
  return all.slice(0, limit);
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
    .where(and(eq(sites.userId, user.id), isNull(sites.deletedAt)));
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
