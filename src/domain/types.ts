export type CheckStatus = "ok" | "warning" | "critical";

export interface Site {
  id: string;
  userId: string | null;
  url: string;
  name: string | null;
  isPublic: boolean;
  intervalMinutes: number;
  createdAt: Date;
  expiresAt: Date | null;
}

export interface Check {
  id: string;
  siteId: string;
  status: CheckStatus;
  statusCode: number | null;
  responseMs: number | null;
  error: string | null;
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
  stats: {
    uptime: number;
    avgResponseMs: number;
    totalChecks: number;
    okChecks: number;
    warningChecks: number;
    criticalChecks: number;
  };
}
