export type PlanTier = "free" | "pro" | "premium";

export interface PlanLimits {
  maxSites: number;
  checkIntervalMinutes: number;
  historyDays: number;
  hasPrivateDashboard: boolean;
  hasEmailAlerts: boolean;
  hasWebhookAlerts: boolean;
  hasStatusPage: boolean;
  hasSslCheck: boolean;
  hasMultiRegion: boolean;
  hasDetailedResponseTime: boolean;
  hasLighthouse: boolean;
  hasPreview: boolean;
}

export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
  free: {
    maxSites: 3,
    checkIntervalMinutes: 5,
    historyDays: 7,
    hasPrivateDashboard: true,
    hasEmailAlerts: false,
    hasWebhookAlerts: false,
    hasStatusPage: false,
    hasSslCheck: true,
    hasMultiRegion: false,
    hasDetailedResponseTime: false,
    hasLighthouse: true,
    hasPreview: false,
  },
  pro: {
    maxSites: 15,
    checkIntervalMinutes: 5,
    historyDays: 30,
    hasPrivateDashboard: true,
    hasEmailAlerts: true,
    hasWebhookAlerts: false,
    hasStatusPage: true,
    hasSslCheck: true,
    hasMultiRegion: false,
    hasDetailedResponseTime: true,
    hasLighthouse: true,
    hasPreview: true,
  },
  premium: {
    maxSites: Infinity,
    checkIntervalMinutes: 1,
    historyDays: 90,
    hasPrivateDashboard: true,
    hasEmailAlerts: true,
    hasWebhookAlerts: true,
    hasStatusPage: true,
    hasSslCheck: true,
    hasMultiRegion: true,
    hasDetailedResponseTime: true,
    hasLighthouse: true,
    hasPreview: true,
  },
};

export const GUEST_PLAN: PlanLimits = {
  maxSites: 1,
  checkIntervalMinutes: 5,
  historyDays: 1,
  hasPrivateDashboard: false,
  hasEmailAlerts: false,
  hasWebhookAlerts: false,
  hasStatusPage: false,
  hasSslCheck: false,
  hasMultiRegion: false,
  hasDetailedResponseTime: false,
  hasLighthouse: false,
  hasPreview: false,
};

export const PLAN_PRICES: Record<string, { monthly: number; yearly: number }> = {
  free: { monthly: 0, yearly: 0 },
  pro: { monthly: 9, yearly: 90 },
  premium: { monthly: 19, yearly: 190 },
};

export function getLimitsForPlan(plan: PlanTier | null): PlanLimits {
  if (!plan) return GUEST_PLAN;
  return PLAN_LIMITS[plan] ?? PLAN_LIMITS.free;
}

export function minIntervalForPlan(plan: PlanTier | null): number {
  return getLimitsForPlan(plan).checkIntervalMinutes;
}

export function historyDaysForPlan(plan: PlanTier | null): number {
  return getLimitsForPlan(plan).historyDays;
}
