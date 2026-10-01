import { connect, type ConnectionOptions } from "node:tls";
import { getDb } from "@/infrastructure/db";
import { sites, sslCerts } from "@/infrastructure/db/schema";
import { logExternalError, logExternalWarning } from "@/infrastructure/logging";
import { and, eq, desc, gt, isNull, or, sql } from "drizzle-orm";

export interface SslInfo {
  valid: boolean;
  issuer: string | null;
  validFrom: Date | null;
  validTo: Date | null;
  daysLeft: number | null;
  error: string | null;
}

function getHostAndPort(url: string): { host: string; port: number } {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname;
    const port = parsed.port ? Number(parsed.port) : 443;
    return { host, port };
  } catch {
    return { host: url, port: 443 };
  }
}

async function probeTls(url: string, timeoutMs = 10000): Promise<SslInfo> {
  const { host, port } = getHostAndPort(url);

  return new Promise((resolve) => {
    const options: ConnectionOptions = {
      host,
      port,
      servername: host,
      rejectUnauthorized: false,
      timeout: timeoutMs,
    };

    let settled = false;
    const finish = (info: SslInfo) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        socket.destroy();
        resolve(info);
      }
    };

    const timer = setTimeout(
      () => {
        logExternalWarning("tls", { host, error: "timeout" });
        finish({ valid: false, issuer: null, validFrom: null, validTo: null, daysLeft: null, error: "Timeout al conectar TLS" });
      },
      timeoutMs
    );

    const socket = connect(options, () => {
      try {
        const cert = socket.getPeerCertificate();
        if (!cert || !cert.subject) {
          logExternalWarning("tls", { host, error: "certificated_not_available" });
          finish({ valid: false, issuer: null, validFrom: null, validTo: null, daysLeft: null, error: "Certificado no disponible" });
          return;
        }
        const issuerRaw = cert.issuer?.O ?? cert.issuer?.CN ?? null;
        const issuer = Array.isArray(issuerRaw) ? issuerRaw[0] : issuerRaw;
        const validFrom = cert.valid_from ? new Date(cert.valid_from) : null;
        const validTo = cert.valid_to ? new Date(cert.valid_to) : null;
        const daysLeft = validTo ? Math.max(0, Math.floor((validTo.getTime() - Date.now()) / (24 * 60 * 60 * 1000))) : null;
        finish({
          valid: validTo ? validTo.getTime() > Date.now() : false,
          issuer,
          validFrom,
          validTo,
          daysLeft,
          error: null,
        });
      } catch (err) {
        logExternalError("tls", { host }, err);
        finish({ valid: false, issuer: null, validFrom: null, validTo: null, daysLeft: null, error: err instanceof Error ? err.message : "Error TLS" });
      }
    });

    socket.on("error", (err) => {
      logExternalError("tls", { host }, err);
      finish({ valid: false, issuer: null, validFrom: null, validTo: null, daysLeft: null, error: err.message });
    });
    socket.on("timeout", () => {
      logExternalWarning("tls", { host, error: "timeout_socket" });
      finish({ valid: false, issuer: null, validFrom: null, validTo: null, daysLeft: null, error: "Timeout TLS" });
    });
  });
}

export async function checkSslBySite(siteId: string): Promise<SslInfo> {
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

  const info = await probeTls(site.url);

  await db.insert(sslCerts).values({
    siteId,
    valid: info.valid,
    issuer: info.issuer,
    validFrom: info.validFrom,
    validTo: info.validTo,
    daysLeft: info.daysLeft,
    error: info.error,
  });

  return info;
}

export async function getLatestSsl(siteId: string) {
  const db = getDb();
  const result = await db
    .select()
    .from(sslCerts)
    .where(eq(sslCerts.siteId, siteId))
    .orderBy(desc(sslCerts.checkAt))
    .limit(1);
  return result[0] ?? null;
}

export async function refreshSslForAll(olderThanHours = 12) {
  const db = getDb();
  const cutoff = new Date(Date.now() - olderThanHours * 60 * 60 * 1000);
  const rows = await db
    .select({ id: sites.id })
    .from(sites)
    .where(
      and(
        isNull(sites.deletedAt),
        or(isNull(sites.expiresAt), gt(sites.expiresAt, new Date())),
        sql`NOT EXISTS (
          SELECT 1 FROM ${sslCerts} sc
          WHERE sc.site_id = ${sites.id} AND sc.check_at > ${cutoff}
        )`
      )
    )
    .limit(100);

  const results = await Promise.allSettled(
    rows.map(async (row) => {
      const info = await checkSslBySite(row.id);
      return { siteId: row.id, ...info };
    })
  );

  const succeeded = results.filter((r) => r.status === "fulfilled").length;
  const failed = results.filter((r) => r.status === "rejected").length;
  return { total: rows.length, succeeded, failed };
}
