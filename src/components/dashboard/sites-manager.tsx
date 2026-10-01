"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { MaterialIcon } from "./material-icon";
import type { SiteWithStats } from "@/domain/types";
import { formatMs, formatUptime } from "@/domain/utils";

interface SitesManagerProps {
  sites: SiteWithStats[];
  minInterval?: number;
}

const ICONS = ["language", "database", "image", "dns", "cloud", "hub"];

export function SitesManager({ sites, minInterval = 5 }: SitesManagerProps) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function startEdit(site: SiteWithStats) {
    setEditingId(site.id);
  }

  async function saveEdit(site: SiteWithStats, name: string, intervalMinutes: number) {
    setPending(true);
    try {
      const res = await fetch(`/api/sites/${site.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, intervalMinutes }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Error al guardar");
        return;
      }
      toast.success("Sitio actualizado");
      setEditingId(null);
      router.refresh();
    } catch {
      toast.error("Error de conexión");
    } finally {
      setPending(false);
    }
  }

  async function removeSite(site: SiteWithStats) {
    if (!window.confirm(`¿Archivar "${site.name ?? site.url}"? Se conservará su historial.`)) return;
    setPending(true);
    try {
      const res = await fetch(`/api/sites/${site.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error ?? "Error al eliminar");
        return;
      }
      toast.success("Sitio archivado; su historial se ha conservado");
      router.refresh();
    } catch {
      toast.error("Error de conexión");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-3">
      {sites.map((site, idx) =>
        editingId === site.id ? (
          <SiteEditRow
            key={site.id}
            site={site}
            pending={pending}
            minInterval={minInterval}
            onCancel={() => setEditingId(null)}
            onSave={(name, interval) => saveEdit(site, name, interval)}
          />
        ) : (
          <div
            key={site.id}
            className="glass-card flex flex-col gap-3 rounded-xl p-4 sm:flex-row sm:items-center"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-black/5 bg-surface shadow-sm">
                <MaterialIcon
                  name={ICONS[idx % ICONS.length]}
                  className={
                    idx % 3 === 1
                      ? "text-secondary"
                      : idx % 3 === 2
                        ? "text-tertiary"
                        : "text-primary"
                  }
                />
              </div>
              <div className="min-w-0">
                <Link
                  href={`/dashboard/${site.id}`}
                  className="truncate text-sm font-semibold text-on-surface hover:text-primary"
                >
                  {site.name ?? site.url}
                </Link>
                <span className="block truncate text-xs text-outline">{site.url}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs text-outline sm:ml-auto">
              <div className="text-center">
                <div className="font-semibold text-on-surface">
                  {formatUptime(site.uptime)}
                </div>
                <div className="text-[10px]">uptime</div>
              </div>
              <div className="text-center">
                <div className="font-semibold text-on-surface">
                  {formatMs(site.avgResponseMs)}
                </div>
                <div className="text-[10px]">latencia</div>
              </div>
              <div className="text-center">
                <div className="font-semibold text-on-surface">
                  {site.intervalMinutes} min
                </div>
                <div className="text-[10px]">chequeo</div>
              </div>
            </div>

            <div className="flex items-center gap-2 border-t border-black/5 pt-3 sm:border-0 sm:pt-0 sm:pl-2">
              <button
                onClick={() => startEdit(site)}
                disabled={pending}
                className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-on-surface-variant transition-colors hover:bg-primary/10 hover:text-primary"
              >
                <MaterialIcon name="edit" className="text-[18px]" />
                Editar
              </button>
              <button
                onClick={() => removeSite(site)}
                disabled={pending}
                className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-error transition-colors hover:bg-error-container/20"
              >
                <MaterialIcon name="delete" className="text-[18px]" />
                Archivar
              </button>
            </div>
          </div>
        )
      )}

      {sites.length === 0 && (
        <p className="py-6 text-center text-sm text-on-surface-variant opacity-70">
          Aún no tienes sitios. Agrega tu primer monitor.
        </p>
      )}
    </div>
  );
}

function SiteEditRow({
  site,
  pending,
  minInterval = 5,
  onCancel,
  onSave,
}: {
  site: SiteWithStats;
  pending: boolean;
  minInterval?: number;
  onCancel: () => void;
  onSave: (name: string, intervalMinutes: number) => void;
}) {
  const [name, setName] = useState(site.name ?? "");
  const [interval, setInterval] = useState(site.intervalMinutes);

  return (
    <div className="glass-card flex flex-col gap-4 rounded-xl p-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-on-surface-variant">
            Título
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-surface-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            placeholder={site.url}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-on-surface-variant">
            Intervalo de chequeo
          </label>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={minInterval}
              max={60}
              value={interval}
              onChange={(e) => setInterval(Number(e.target.value))}
              className="h-2 flex-1 cursor-pointer appearance-none rounded-lg bg-surface-variant accent-primary"
            />
            <span className="w-16 shrink-0 rounded-full bg-primary/10 px-2 py-1 text-center text-sm font-medium text-primary">
              {interval} min
            </span>
          </div>
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t border-black/5 pt-3">
        <button
          onClick={onCancel}
          disabled={pending}
          className="rounded-lg px-4 py-2 text-sm font-medium text-on-surface-variant transition-colors hover:bg-surface-container"
        >
          Cancelar
        </button>
        <button
          onClick={() => onSave(name, interval)}
          disabled={pending}
          className="flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-fixed-variant"
        >
          <MaterialIcon name="save" className="text-[18px]" />
          Guardar
        </button>
      </div>
    </div>
  );
}
