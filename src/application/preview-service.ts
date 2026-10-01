import { getDb } from "@/infrastructure/db";
import { sites } from "@/infrastructure/db/schema";
import { logExternalError, logExternalWarning } from "@/infrastructure/logging";
import { and, eq, gt, isNull, or, sql } from "drizzle-orm";

const MAX_HTML_BYTES = 1024 * 512;

export interface OgMeta {
  title: string | null;
  description: string | null;
  ogImage: string | null;
  favicon: string | null;
}

function decodeEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function readAttr(tag: string, attr: string): string | null {
  const re = new RegExp(`${attr}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i");
  const match = tag.match(re);
  if (!match) return null;
  return (match[2] ?? match[3] ?? match[4] ?? "").trim();
}

function normalizeImageUrl(raw: string, baseUrl: string): string | null {
  if (!raw) return null;
  try {
    return new URL(raw, baseUrl).toString();
  } catch {
    return null;
  }
}

export async function fetchOgMeta(
  url: string,
  timeoutMs = 15000
): Promise<OgMeta> {
  let target = url.trim();
  if (!/^https?:\/\//i.test(target)) target = `https://${target}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(target, {
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "user-agent":
          "Mozilla/5.0 (compatible; SiteWatcher/1.0; +https://sitewatcher.app)",
        accept: "text/html,application/xhtml+xml",
      },
    });

    if (res.status >= 400) {
      logExternalWarning("preview", {
        url: target,
        status: res.status,
        final_url: res.url || target,
      });
    }

    const html = await res.text();
    const head = html.length > MAX_HTML_BYTES ? html.slice(0, MAX_HTML_BYTES) : html;
    const baseUrl = res.url || target;

    let title: string | null = null;
    let description: string | null = null;
    let ogImage: string | null = null;
    let favicon: string | null = null;

    const titleMatch = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (titleMatch) title = decodeEntities(titleMatch[1]).trim() || null;

    for (const m of head.matchAll(/<meta[^>]*>/gi)) {
      const tag = m[0];
      const property = readAttr(tag, "property")?.toLowerCase();
      const name = readAttr(tag, "name")?.toLowerCase();
      const content = readAttr(tag, "content");

      if (!content) continue;

      if (property === "og:title") title = decodeEntities(content).trim();
      else if (property === "og:description") description = decodeEntities(content).trim();
      else if (property === "og:image") ogImage = normalizeImageUrl(content, baseUrl);
      else if ((name === "description" || name === "twitter:description") && !description) {
        description = decodeEntities(content).trim();
      }
    }

    for (const m of head.matchAll(/<link[^>]*>/gi)) {
      const tag = m[0];
      const rel = readAttr(tag, "rel")?.toLowerCase();
      if (rel && rel.split(/\s+/).includes("icon") && !favicon) {
        const href = readAttr(tag, "href");
        if (href) favicon = normalizeImageUrl(href, baseUrl);
      }
    }

    if (!favicon) {
      const parsed = new URL(baseUrl);
      favicon = `${parsed.protocol}//${parsed.host}/favicon.ico`;
    }

    return {
      title: title ?? null,
      description: description ?? null,
      ogImage: ogImage ?? null,
      favicon: favicon ?? null,
    };
  } catch (err) {
    logExternalError("preview", { url: target }, err);
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function refreshPreview(siteId: string): Promise<OgMeta> {
  const db = getDb();
  const now = new Date();
  const [site] = await db
    .select()
    .from(sites)
    .where(
      and(
        eq(sites.id, siteId),
        isNull(sites.deletedAt),
        or(isNull(sites.expiresAt), gt(sites.expiresAt, now))
      )
    )
    .limit(1);
  if (!site) throw new Error("Sitio no encontrado");

  const meta = await fetchOgMeta(site.url);

  await db
    .update(sites)
    .set({
      ogTitle: meta.title,
      ogDescription: meta.description,
      ogImage: meta.ogImage,
      favicon: meta.favicon,
      previewUpdatedAt: new Date(),
    })
    .where(and(eq(sites.id, siteId), isNull(sites.deletedAt)));

  return meta;
}

export async function refreshPreviewForAll(olderThanHours = 168) {
  const db = getDb();
  const cutoff = new Date(Date.now() - olderThanHours * 60 * 60 * 1000);
  const rows = await db
    .select({ id: sites.id })
    .from(sites)
    .where(
      and(
        isNull(sites.deletedAt),
        or(isNull(sites.expiresAt), gt(sites.expiresAt, new Date())),
        sql`(${sites.previewUpdatedAt} IS NULL OR ${sites.previewUpdatedAt} < ${cutoff})`
      )
    )
    .limit(50);

  const results = await Promise.allSettled(
    rows.map(async (row) => {
      const meta = await refreshPreview(row.id);
      return { siteId: row.id, ...meta };
    })
  );

  const succeeded = results.filter((r) => r.status === "fulfilled").length;
  const failed = results.filter((r) => r.status === "rejected").length;
  return { total: rows.length, succeeded, failed };
}
