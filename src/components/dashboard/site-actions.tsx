"use client";

import { useState } from "react";
import { toast } from "sonner";
import { MaterialIcon } from "./material-icon";

export function SiteActions({ siteId }: { siteId: string }) {
  const [checking, setChecking] = useState(false);

  async function recheck() {
    setChecking(true);
    try {
      const res = await fetch(`/api/checks/${siteId}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.ran) {
        toast.error(data.error ?? "No se pudo comprobar el sitio");
        return;
      }

      await fetch(`/api/previews/${siteId}`, { method: "POST" }).catch(
        () => {}
      );
      window.location.reload();
    } catch {
      toast.error("Error de conexión");
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="flex gap-3">
      <a
        href={`/api/checks/${siteId}?export=csv&hours=${90 * 24}`}
        className="flex items-center gap-2 rounded-lg border border-outline-variant/40 px-4 py-2 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container"
      >
        <MaterialIcon name="download" className="text-sm" />
        Export Report
      </a>
      <button
        onClick={recheck}
        disabled={checking}
        className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary shadow-sm transition-colors hover:bg-primary-fixed-dim disabled:opacity-60"
      >
        <MaterialIcon name={checking ? "sync" : "refresh"} className="text-sm" />
        {checking ? "Comprobando…" : "Re-check Now"}
      </button>
    </div>
  );
}