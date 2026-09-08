"use client";

import { useState } from "react";
import { toast } from "sonner";
import { DashboardShell } from "./shell";
import { MaterialIcon } from "./material-icon";
import { PLAN_PRICES, PLAN_LIMITS } from "@/domain/plans";
import type { PlanTier } from "@/domain/plans";
import type { DashboardUser } from "./get-user";

const PLAN_LABELS: Record<string, string> = {
  free: "Gratis",
  pro: "Pro",
  premium: "Premium",
};

const PLAN_COLORS: Record<string, string> = {
  free: "text-on-surface-variant",
  pro: "text-primary",
  premium: "text-[#7c3aed]",
};

interface PlansDashboardProps {
  user: DashboardUser | null;
  currentPlan: string;
}

export function PlansDashboard({ user, currentPlan }: PlansDashboardProps) {
  const [plan, setPlan] = useState(currentPlan);
  const [saving, setSaving] = useState(false);

  async function switchPlan(newPlan: PlanTier) {
    if (newPlan === plan) return;
    setSaving(true);
    try {
      const res = await fetch("/api/me/plan", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: newPlan }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "No se pudo cambiar el plan");
        return;
      }
      setPlan(newPlan);
      toast.success(`Plan cambiado a ${PLAN_LABELS[newPlan] ?? newPlan}`);
    } catch {
      toast.error("Error de conexión");
    } finally {
      setSaving(false);
    }
  }

  const plans = ["free", "pro", "premium"] as const;

  return (
    <DashboardShell user={user} active="dashboard" title="Gestión de Planes">
      <div className="mx-auto max-w-5xl space-y-8">
        <div>
          <h2 className="text-3xl font-semibold tracking-[-0.01em] text-on-surface">
            Planes
          </h2>
          <p className="mt-2 text-on-surface-variant">
            Tu plan actual:{" "}
            <span className="font-semibold text-on-surface">
              {PLAN_LABELS[plan] ?? plan}
            </span>
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((p) => {
            const isActive = plan === p;
            const price = PLAN_PRICES[p];
            const limits = PLAN_LIMITS[p];

            return (
              <div
                key={p}
                className={`rounded-2xl p-6 shadow-sm transition-shadow hover:shadow-md ${
                  isActive
                    ? "border-2 border-primary bg-primary/[0.03] shadow-lg"
                    : "border border-white/60 bg-surface-container-lowest"
                }`}
              >
                <div className="mb-4 flex items-center justify-between">
                  <h3
                    className={`text-xl font-semibold ${PLAN_COLORS[p]}`}
                  >
                    {PLAN_LABELS[p]}
                  </h3>
                  {isActive && (
                    <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                      Actual
                    </span>
                  )}
                </div>
                <p className="mb-4 text-3xl font-bold text-on-surface">
                  €{price.monthly}
                  <span className="text-base font-normal text-on-surface-variant">
                    /mes
                  </span>
                </p>
                <ul className="mb-6 space-y-2 text-sm text-on-surface-variant">
                  <li className="flex items-center gap-2">
                    <MaterialIcon
                      name="check_circle"
                      className="text-[16px] text-primary"
                    />
                    {limits.maxSites === Infinity
                      ? "Sitios ilimitados"
                      : `${limits.maxSites} sitios monitoreados`}
                  </li>
                  <li className="flex items-center gap-2">
                    <MaterialIcon
                      name="check_circle"
                      className="text-[16px] text-primary"
                    />
                    Chequeos cada {limits.checkIntervalMinutes} min
                  </li>
                  <li className="flex items-center gap-2">
                    <MaterialIcon
                      name="check_circle"
                      className="text-[16px] text-primary"
                    />
                    Historial de {limits.historyDays} días
                  </li>
                  {limits.hasEmailAlerts && (
                    <li className="flex items-center gap-2">
                      <MaterialIcon
                        name="check_circle"
                        className="text-[16px] text-primary"
                      />
                      Alertas por email
                    </li>
                  )}
                  {limits.hasWebhookAlerts && (
                    <li className="flex items-center gap-2">
                      <MaterialIcon
                        name="check_circle"
                        className="text-[16px] text-primary"
                      />
                      Alertas por webhook
                    </li>
                  )}
                  {limits.hasPreview && (
                    <li className="flex items-center gap-2">
                      <MaterialIcon
                        name="check_circle"
                        className="text-[16px] text-primary"
                      />
                      Vista previa del sitio
                    </li>
                  )}
                </ul>
                {!isActive && (
                  <button
                    onClick={() => switchPlan(p)}
                    disabled={saving}
                    className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-on-primary shadow-sm transition-colors hover:bg-primary/90 disabled:opacity-60"
                  >
                    {saving ? "Cambiando..." : "Cambiar a este plan"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </DashboardShell>
  );
}