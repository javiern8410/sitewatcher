"use client";

import { useState, useCallback } from "react";
import { MaterialIcon } from "./material-icon";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Check } from "@/domain/types";
import { formatMs } from "@/domain/utils";

const MAX_HOURS = 90 * 24;

export function ViewLogsButton({
  siteId,
  maxHours = MAX_HOURS,
}: {
  siteId: string;
  maxHours?: number;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [checks, setChecks] = useState<Check[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/checks/${siteId}?hours=${maxHours}`);
      if (!res.ok) {
        setError("No se pudieron cargar los logs");
        setChecks([]);
        return;
      }
      const data = await res.json();
      setChecks(data.checks ?? []);
    } catch {
      setError("Error de conexión");
      setChecks([]);
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  }, [siteId, maxHours]);

  function openModal() {
    setOpen(true);
    if (!loaded) load();
  }

  return (
    <>
      <button
        onClick={openModal}
        className="text-xs text-primary hover:text-primary-fixed"
      >
        Ver todos los logs
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Diagnostic Logs</DialogTitle>
          </DialogHeader>
          {error && (
            <p className="text-sm text-error">{error}</p>
          )}
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-on-surface-variant">
              <MaterialIcon name="sync" className="animate-spin text-[18px]" />
              Cargando logs…
            </div>
          ) : (
            <div className="max-h-[60vh] overflow-y-auto rounded-lg border border-outline-variant/20">
              <table className="w-full border-collapse text-left">
                <thead className="sticky top-0 bg-surface-container">
                  <tr>
                    {["Estado", "Hora", "Tiempo", "Código", "Error"].map((h) => (
                      <th
                        key={h}
                        className="p-3 text-xs font-medium text-on-surface-variant"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/10 text-sm text-on-surface">
                  {checks.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-on-surface-variant">
                        Sin chequeos registrados en el historial disponible
                      </td>
                    </tr>
                  ) : (
                    checks.map((check) => (
                      <tr key={check.id} className="transition-colors hover:bg-surface-container/30">
                        <td className="p-3">
                          <span
                            className={
                              "inline-flex items-center gap-1 " +
                              (check.status === "ok"
                                ? "text-primary"
                                : check.status === "warning"
                                  ? "text-tertiary"
                                  : "text-error")
                            }
                          >
                            <MaterialIcon
                              name={
                                check.status === "ok"
                                  ? "check_circle"
                                  : check.status === "warning"
                                    ? "warning"
                                    : "cancel"
                              }
                              className="text-[14px]"
                            />
                            {check.status === "ok"
                              ? "OK"
                              : check.status === "warning"
                                ? "Slow"
                                : "Down"}
                          </span>
                        </td>
                        <td className="p-3">
                          {new Date(check.checkedAt).toLocaleString("es-ES")}
                        </td>
                        <td className="p-3">{formatMs(check.responseMs)}</td>
                        <td className="p-3 font-mono">{check.statusCode ?? "—"}</td>
                        <td className="max-w-[220px] truncate p-3" title={check.error ?? undefined}>
                          {check.error ?? "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
          <button
            onClick={load}
            disabled={loading}
            className="mt-2 flex items-center justify-center gap-2 rounded-lg border border-outline-variant/40 px-4 py-2 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
          >
            <MaterialIcon name="refresh" className="text-sm" />
            {loading ? "Cargando…" : "Recargar logs"}
          </button>
        </DialogContent>
      </Dialog>
    </>
  );
}
