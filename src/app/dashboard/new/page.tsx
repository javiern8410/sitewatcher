import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { DashboardShell } from "@/components/dashboard/shell";
import { MaterialIcon } from "@/components/dashboard/material-icon";
import { AddSiteForm } from "@/components/landing/add-site-form";
import { getDashboardUser } from "@/components/dashboard/get-user";
import { getUserByClerkId } from "@/application/user-service";
import { minIntervalForPlan, type PlanTier } from "@/domain/plans";

export const dynamic = "force-dynamic";

export default async function NewMonitorPage() {
  const { userId } = await auth();
  const [dashUser, dbUser] = await Promise.all([
    getDashboardUser(),
    userId ? getUserByClerkId(userId) : null,
  ]);

  const minInterval = minIntervalForPlan(dbUser ? (dbUser.plan as PlanTier) : null);

  return (
    <DashboardShell user={dashUser} active="dashboard" title="Site Monitor">
      <div className="mx-auto w-full max-w-[1440px]">
        {/* Contextual back */}
        <header className="z-10 flex items-center justify-between py-4">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 rounded-lg border border-transparent px-4 py-2 text-sm font-medium text-primary transition-colors hover:border-primary/20 hover:bg-primary/10"
          >
            <MaterialIcon name="arrow_back" />
            Volver al dashboard
          </Link>
          <div className="text-2xl font-semibold text-on-surface opacity-80">
            Site Monitor
          </div>
        </header>

        {/* Header Section */}
        <div className="mb-8 text-center md:text-left">
          <h1 className="mb-2 text-[48px] font-bold leading-[56px] tracking-[-0.02em] text-on-surface">
            Configure New Monitor
          </h1>
          <p className="max-w-2xl text-lg text-on-surface-variant">
            Ingresa los detalles para empezar a monitorear uptime, rendimiento y recibir
            alertas para tus endpoints.
          </p>
        </div>

        {/* Grid: Form (Left) & Preview (Right) */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="glass-panel rounded-xl p-6 lg:p-8">
              <AddSiteForm isAuthenticated={true} minInterval={minInterval} />
            </div>
          </div>

          {/* Right Column: Live Preview */}
          <div className="relative lg:col-span-5 lg:sticky lg:top-6">
            <h3 className="mb-4 pl-2 text-2xl font-semibold text-on-surface-variant">
              Dashboard Preview
            </h3>
            <div className="group glass-panel relative overflow-hidden rounded-2xl p-6">
              <div className="absolute -right-10 -top-10 z-0 h-32 w-32 rounded-full bg-primary/10 blur-2xl"></div>
              <div className="relative z-10">
                <div className="mb-6 flex items-start justify-between">
                  <div>
                    <h4 className="max-w-[200px] truncate text-2xl font-semibold text-on-surface">
                      Nuevo Monitor
                    </h4>
                    <p className="max-w-[200px] truncate text-base text-outline">
                      https://...
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-full border border-outline-variant/30 bg-surface-variant/50 px-3 py-1 backdrop-blur-sm">
                    <div className="h-2 w-2 animate-pulse rounded-full bg-outline"></div>
                    <span className="text-xs uppercase tracking-wider text-on-surface-variant">
                      Pending
                    </span>
                  </div>
                </div>
                <div className="mb-8 flex items-end gap-3">
                  <div className="text-[48px] font-bold leading-[56px] tracking-[-0.02em] text-on-surface opacity-30">
                    --
                  </div>
                  <div className="mb-2 text-base text-outline">ms</div>
                </div>
                <div className="relative h-16 w-full">
                  <svg className="h-full w-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 100 30">
                    <path
                      className="text-outline-variant/40"
                      d="M0,25 C20,25 30,15 50,15 C70,15 80,5 100,5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                  </svg>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-surface-variant/50 pt-3">
                  <span className="flex items-center gap-1 text-xs text-outline">
                    <MaterialIcon name="schedule" className="text-[16px]" />
                    Checks every 5m
                  </span>
                  <span className="text-xs text-outline">Uptime: --%</span>
                </div>
              </div>
            </div>
            <p className="mt-6 flex items-center justify-center gap-1 text-center text-xs text-outline">
              <MaterialIcon name="info" className="text-[16px]" />
              Así aparecerá tu monitor en el dashboard principal.
            </p>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
