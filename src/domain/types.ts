export type CheckStatus = "ok" | "warning" | "critical";

export interface Site {
  id: string;
  userId: string | null;
  url: string;
  name: string | null;
  isPublic: boolean;
  intervalMinutes: number;
  lastCheckedAt: Date | null;
  lastResponseMs: number | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImage: string | null;
  favicon: string | null;
  previewUpdatedAt: Date | null;
  createdAt: Date;
  expiresAt: Date | null;
  deletedAt: Date | null;
}

export interface Check {
  id: string;
  siteId: string;
  status: CheckStatus;
  statusCode: number | null;
  responseMs: number | null;
  error: string | null;
  intervalMinutes?: number | null;
  checkedAt: Date;
}

export interface SiteWithStats extends Site {
  uptime: number;
  avgResponseMs: number;
  lastCheck: Check | null;
  totalChecks: number;
  okChecks: number;
}

export interface DashboardData {
  site: Site;
  checks: Check[];
  historyDays: number;
  stats: {
    uptime: number;
    avgResponseMs: number;
    totalChecks: number;
    okChecks: number;
    warningChecks: number;
    criticalChecks: number;
  };
}

export interface Audit {
  id: string;
  siteId: string;
  runAt: Date;
  performance: number | null;
  accessibility: number | null;
  bestPractices: number | null;
  seo: number | null;
  lcpMs: number | null;
  cls: number | null;
  inpMs: number | null;
  fcpMs: number | null;
  tbtMs: number | null;
  mobile: boolean;
  error: string | null;
}

export interface SslInfo {
  id: string;
  siteId: string;
  checkAt: Date;
  valid: boolean;
  issuer: string | null;
  validFrom: Date | null;
  validTo: Date | null;
  daysLeft: number | null;
  error: string | null;
}
