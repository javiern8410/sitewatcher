import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DashboardShell } from "./shell";
import type { SiteWithStats, Check } from "@/domain/types";
import { formatMs, getStatusBadgeVariant } from "@/domain/utils";
import type { DashboardUser } from "./get-user";

interface AlertWithSite extends Check {
  siteName: string;
}

interface DashboardAlertsViewProps {
  user: DashboardUser | null;
  sites: SiteWithStats[];
  alerts: AlertWithSite[];
  from: Date;
  to: Date | null;
  selectedSiteId: string | null;
}

const STATUS_LABEL: Record<string, string> = {
  ok: "Online",
  warning: "Advertencia",
  critical: "Caído",
};

function toDateInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function DashboardAlertsView({
  user,
  sites,
  alerts,
  from,
  to,
  selectedSiteId,
}: DashboardAlertsViewProps) {
  return (
    <DashboardShell user={user} active="alerts" title="Alertas">
      <div className="space-y-6">
        <div>
          <h2 className="mb-2 text-[32px] font-semibold tracking-[-0.01em] text-on-surface">
            Alertas
          </h2>
          <p className="text-base text-on-surface-variant">
            Incidentes de caída y lentitud de tus monitores.
          </p>
        </div>

        {/* Filters */}
        <form
          method="GET"
          action="/dashboard/alerts"
          className="flex flex-wrap items-end gap-4 rounded-xl border border-outline-variant/20 bg-surface p-4"
        >
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-on-surface-variant">
              Sitio
            </label>
            <select
              name="site"
              defaultValue={selectedSiteId ?? ""}
              className="rounded-lg border border-outline-variant/30 bg-background px-3 py-2 text-sm text-on-surface focus:border-primary focus:ring-primary"
            >
              <option value="">Todos los sitios</option>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name ?? s.url}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-on-surface-variant">
              Desde
            </label>
            <input
              type="date"
              name="from"
              defaultValue={toDateInputValue(from)}
              className="rounded-lg border border-outline-variant/30 bg-background px-3 py-2 text-sm text-on-surface focus:border-primary focus:ring-primary"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-on-surface-variant">
              Hasta
            </label>
            <input
              type="date"
              name="to"
              defaultValue={to ? toDateInputValue(to) : ""}
              className="rounded-lg border border-outline-variant/30 bg-background px-3 py-2 text-sm text-on-surface focus:border-primary focus:ring-primary"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-fixed-variant"
          >
            Aplicar
          </button>
        </form>

        {/* Alerts table */}
        <div className="overflow-hidden rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sitio</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Código HTTP</TableHead>
                <TableHead>Tiempo</TableHead>
                <TableHead>Error</TableHead>
                <TableHead>Hora</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {alerts.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No hay alertas en el rango seleccionado
                  </TableCell>
                </TableRow>
              ) : (
                alerts.map((alert) => (
                  <TableRow key={alert.id}>
                    <TableCell className="max-w-[220px] truncate font-medium text-on-surface">
                      {alert.siteName}
                    </TableCell>
                    <TableCell>
                      <Badge variant={getStatusBadgeVariant(alert.status)}>
                        {STATUS_LABEL[alert.status] ?? alert.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{alert.statusCode ?? "—"}</TableCell>
                    <TableCell>{formatMs(alert.responseMs)}</TableCell>
                    <TableCell
                      className="max-w-[200px] truncate"
                      title={alert.error ?? undefined}
                    >
                      {alert.error ?? "—"}
                    </TableCell>
                    <TableCell>
                      {new Date(alert.checkedAt).toLocaleString("es-ES", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </DashboardShell>
  );
}
