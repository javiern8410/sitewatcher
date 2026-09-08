"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { MaterialIcon } from "@/components/dashboard/material-icon";

interface AddSiteFormProps {
  isAuthenticated: boolean;
  minInterval?: number;
}

export function AddSiteForm({ isAuthenticated, minInterval }: AddSiteFormProps) {
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [interval, setInterval] = useState(5);
  const [loading, setLoading] = useState(false);
  const [channels, setChannels] = useState<Record<string, boolean>>({
    email: true,
    slack: false,
    sms: false,
  });
  const router = useRouter();

  const isPublic = !isAuthenticated;
  const min = isPublic ? 5 : (minInterval ?? 5);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;

    setLoading(true);
    try {
      const res = await fetch("/api/sites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: url.trim(),
          name: name.trim() || null,
          intervalMinutes: interval,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Error al agregar el sitio");
        return;
      }

      toast.success("Sitio agregado correctamente");
      setUrl("");
      setName("");
      setInterval(5);
      router.refresh();

      if (!isAuthenticated) {
        setTimeout(() => {
          router.push(`/public/${data.id}`);
        }, 800);
      }
    } catch {
      toast.error("Error de conexión");
    } finally {
      setLoading(false);
    }
  }

  const toggleChannel = (key: keyof typeof channels) =>
    setChannels((c) => ({ ...c, [key]: !c[key] }));

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Basic Info Section */}
      <section className="space-y-4">
        <div className="mb-4 flex items-center gap-2 border-b border-surface-variant pb-2">
          <MaterialIcon name="language" className="text-primary" />
          <h2 className="text-2xl font-semibold text-on-surface">Endpoint Target</h2>
        </div>
        <div>
          <label
            htmlFor="monitorName"
            className="mb-1 block text-sm font-medium text-on-surface-variant"
          >
            Nombre descriptivo
          </label>
          <input
            id="monitorName"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Production API"
            type="text"
            className="w-full rounded-lg border border-surface-variant bg-surface-container-lowest px-4 py-3 text-base text-on-surface shadow-sm transition-all placeholder:text-outline focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
        <div>
          <label
            htmlFor="monitorUrl"
            className="mb-1 block text-sm font-medium text-on-surface-variant"
          >
            URL de destino
          </label>
          <div className="relative">
            <MaterialIcon
              name="link"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-outline-variant"
            />
            <input
              id="monitorUrl"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://api.example.com/health"
              type="url"
              required
              className="w-full rounded-lg border border-surface-variant bg-surface-container-lowest py-3 pl-11 pr-4 text-base text-on-surface shadow-sm transition-all placeholder:text-outline focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>
      </section>

      {/* Monitoring Parameters */}
      <section className="space-y-4 pt-4">
        <div className="mb-4 flex items-center gap-2 border-b border-surface-variant pb-2">
          <MaterialIcon name="tune" className="text-primary" />
          <h2 className="text-2xl font-semibold text-on-surface">
            Monitoring Parameters
          </h2>
        </div>

        <div className="space-y-4 rounded-lg border border-white/60 bg-surface-container-low/50 p-4">
          <div className="flex items-center justify-between">
            <label htmlFor="intervalSlider" className="text-sm font-medium text-on-surface">
              Check Interval
            </label>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
              {interval} minute{interval > 1 ? "s" : ""}
            </span>
          </div>
          <input
            id="intervalSlider"
            type="range"
            min={min}
            max={60}
            value={interval}
            onChange={(e) =>
              setInterval(Math.max(min, Number(e.target.value)))
            }
            className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-surface-variant accent-primary"
          />
          <div className="flex justify-between px-1 text-xs text-outline">
            <span>{min} min</span>
            <span>60 mins</span>
          </div>
        </div>
      </section>

      {/* Notification Channels */}
      {isAuthenticated ? (
        <section className="space-y-4 pt-4">
          <div className="mb-4 flex items-center gap-2 border-b border-surface-variant pb-2">
            <MaterialIcon name="notifications_active" className="text-primary" />
            <h2 className="text-2xl font-semibold text-on-surface">
              Notification Channels
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(
              [
                { key: "email", icon: "mail", label: "Email" },
                { key: "slack", icon: "tag", label: "Slack" },
                { key: "sms", icon: "sms", label: "SMS" },
              ] as const
            ).map((ch) => (
              <button
                key={ch.key}
                type="button"
                onClick={() => toggleChannel(ch.key)}
                className={
                  "flex flex-col items-center justify-center rounded-lg border p-4 transition-all hover:bg-surface-container " +
                  (channels[ch.key]
                    ? "border-primary bg-primary/5 text-primary"
                    : "border-surface-variant bg-surface-container-lowest text-on-surface-variant")
                }
              >
                <MaterialIcon name={ch.icon} filled className="mb-2 text-[28px]" />
                <span className="text-sm font-medium">{ch.label}</span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <section className="space-y-3 pt-4">
          <div className="mb-4 flex items-center gap-2 border-b border-surface-variant pb-2">
            <MaterialIcon name="notifications_active" className="text-outline" />
            <h2 className="text-2xl font-semibold text-on-surface-variant">
              Notification Channels
            </h2>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-outline-variant bg-surface-container-low/50 p-4">
            <MaterialIcon name="lock" className="text-outline-variant" />
            <p className="text-sm text-on-surface-variant">
              Las alertas no están disponibles sin una cuenta.{" "}
              <Link href="/sign-up" className="font-medium text-primary underline">
                Regístrate gratis
              </Link>{" "}
              para activar notificaciones por email, Slack y SMS.
            </p>
          </div>
        </section>
      )}

      {/* Upsell para usuarios públicos */}
      {isPublic && (
        <div className="mt-2 rounded-xl border border-primary/30 bg-primary/5 p-4">
          <div className="flex items-start gap-3">
            <MaterialIcon name="workspace_premium" className="mt-0.5 text-primary" />
            <div className="space-y-2">
              <p className="text-sm font-semibold text-on-surface">
                Desbloquea todo con una cuenta
              </p>
              <p className="text-sm text-on-surface-variant">
                Con el plan gratuito obtienes un dashboard privado y chequeos cada 5
                minutos. El plan{" "}
                <span className="font-medium text-on-surface">Pro</span> añade
                alertas por email y un historial de 30 días.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/sign-up"
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-fixed-variant"
                >
                  <MaterialIcon name="person_add" />
                  Registrarme gratis
                </Link>
                <Link
                  href="/#planes"
                  className="inline-flex items-center gap-2 rounded-lg border border-primary px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/10"
                >
                  <MaterialIcon name="payments" />
                  Ver planes Pro
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Primary Action */}
      <div className="mt-6 border-t border-surface-variant pt-6">
        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-4 text-2xl font-semibold text-on-primary shadow-[0_4px_14px_rgba(0,107,95,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-primary-fixed-variant hover:shadow-[0_6px_20px_rgba(0,107,95,0.4)]"
        >
          <MaterialIcon name="rocket_launch" />
          {loading ? "Agregando..." : "Empezar a monitorear"}
        </button>
      </div>
    </form>
  );
}
