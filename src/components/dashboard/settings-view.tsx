"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { useClerk } from "@clerk/nextjs";
import { DashboardShell } from "./shell";
import { MaterialIcon } from "./material-icon";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { UserSettings } from "@/application/user-settings-service";
import type { DashboardUser } from "./get-user";

interface SettingsDashboardProps {
  user: DashboardUser | null;
  settings: UserSettings;
}

export function SettingsDashboard({ user, settings }: SettingsDashboardProps) {
  const router = useRouter();
  const clerk = useClerk();
  const [form, setForm] = useState({
    timezone: settings.timezone,
    locale: settings.locale,
    theme: settings.theme,
    emailAlerts: settings.emailAlerts,
    defaultHistoryDays: settings.defaultHistoryDays,
    webhookUrl: settings.webhookUrl ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  const requiredConfirmText = (user?.email ?? "ELIMINAR");
  const canConfirmDelete =
    confirmText.trim().toLowerCase() === requiredConfirmText.toLowerCase();

  async function saveSettings() {
    setSaving(true);
    try {
      const res = await fetch("/api/me/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "No se pudieron guardar los ajustes");
        return;
      }
      toast.success("Ajustes guardados");
    } catch {
      toast.error("Error de conexión");
    } finally {
      setSaving(false);
    }
  }

  async function deleteAccount() {
    setDeleting(true);
    try {
      const res = await fetch("/api/me", { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "No se pudo eliminar la cuenta");
        return;
      }
      toast.success(
        data.clerkBanPending
          ? "Cuenta desactivada. El cierre de sesiones se reintentará automáticamente."
          : "Cuenta desactivada y sesiones revocadas. Redirigiendo..."
      );
      await clerk.signOut().catch(() => undefined);
      router.push("/");
    } catch {
      toast.error("Error de conexión");
    } finally {
      setDeleting(false);
      setConfirmOpen(false);
      setConfirmText("");
    }
  }

  return (
    <DashboardShell user={user} active="dashboard" title="Configuración">
      <div className="mx-auto max-w-3xl space-y-8">
        <h2 className="text-3xl font-semibold tracking-[-0.01em] text-on-surface">
          Configuración
        </h2>

        {/* Perfil */}
        <section className="rounded-2xl border border-white/60 bg-surface-container-lowest p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-semibold text-on-surface">
            Perfil
          </h3>
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-on-surface-variant">
                Nombre de usuario
              </label>
              <p className="text-on-surface">
                {user?.name ?? "Sin nombre"}
              </p>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-on-surface-variant">
                Email
              </label>
              <p className="text-on-surface">
                {user?.email ?? "Sin email"}
              </p>
            </div>
          </div>
        </section>

        {/* Preferencias */}
        <section className="rounded-2xl border border-white/60 bg-surface-container-lowest p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-semibold text-on-surface">
            Preferencias
          </h3>
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-on-surface-variant">
                  Zona horaria
                </label>
                <select
                  value={form.timezone}
                  onChange={(e) =>
                    setForm({ ...form, timezone: e.target.value })
                  }
                  className="w-full rounded-lg border border-outline-variant/30 bg-background px-3 py-2 text-sm text-on-surface focus:border-primary focus:ring-primary"
                >
                  <option value="UTC">UTC</option>
                  <option value="Europe/Madrid">Europa / Madrid</option>
                  <option value="America/Mexico_City">América / Ciudad de México</option>
                  <option value="America/Argentina/Buenos_Aires">América / Buenos Aires</option>
                  <option value="America/New_York">América / Nueva York</option>
                  <option value="Asia/Tokyo">Asia / Tokio</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-on-surface-variant">
                  Idioma
                </label>
                <select
                  value={form.locale}
                  onChange={(e) =>
                    setForm({ ...form, locale: e.target.value })
                  }
                  className="w-full rounded-lg border border-outline-variant/30 bg-background px-3 py-2 text-sm text-on-surface focus:border-primary focus:ring-primary"
                >
                  <option value="es">Español</option>
                  <option value="en">English</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-on-surface-variant">
                  Tema
                </label>
                <select
                  value={form.theme}
                  onChange={(e) =>
                    setForm({ ...form, theme: e.target.value })
                  }
                  className="w-full rounded-lg border border-outline-variant/30 bg-background px-3 py-2 text-sm text-on-surface focus:border-primary focus:ring-primary"
                >
                  <option value="light">Claro</option>
                  <option value="dark">Oscuro</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-on-surface-variant">
                  Días de historial por defecto
                </label>
                <select
                  value={form.defaultHistoryDays}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      defaultHistoryDays: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg border border-outline-variant/30 bg-background px-3 py-2 text-sm text-on-surface focus:border-primary focus:ring-primary"
                >
                  <option value={7}>7 días</option>
                  <option value={14}>14 días</option>
                  <option value={30}>30 días</option>
                  <option value={60}>60 días</option>
                  <option value={90}>90 días</option>
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* Notificaciones */}
        <section className="rounded-2xl border border-white/60 bg-surface-container-lowest p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-semibold text-on-surface">
            Notificaciones
          </h3>
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={form.emailAlerts}
              onChange={(e) =>
                setForm({ ...form, emailAlerts: e.target.checked })
              }
              className="h-4 w-4 rounded border-outline-variant/30 text-primary focus:ring-primary"
            />
            <span className="text-sm text-on-surface">
              Recibir alertas por email
            </span>
          </label>
          <div className="mt-4">
            <label className="mb-1 block text-sm font-medium text-on-surface-variant">
              Webhook URL (opcional)
            </label>
            <input
              type="url"
              value={form.webhookUrl}
              onChange={(e) =>
                setForm({ ...form, webhookUrl: e.target.value })
              }
              placeholder="https://tu-servicio.com/webhook"
              className="w-full rounded-lg border border-outline-variant/30 bg-background px-3 py-2 text-sm text-on-surface focus:border-primary focus:ring-primary"
            />
          </div>
        </section>

        {/* Guardar */}
        <div className="flex justify-end">
          <button
            onClick={saveSettings}
            disabled={saving}
            className="rounded-xl bg-primary px-8 py-3 text-sm font-semibold text-on-primary shadow-sm transition-colors hover:bg-primary/90 disabled:opacity-60"
          >
            {saving ? "Guardando..." : "Guardar ajustes"}
          </button>
        </div>

        {/* Zona de peligro */}
        <section className="rounded-2xl border border-error/20 bg-error/5 p-6">
          <h3 className="mb-2 text-lg font-semibold text-error">
            Zona de peligro
          </h3>
          <p className="mb-4 text-sm text-on-surface-variant">
            Desactivar la cuenta archivará tus sitios, chequeos y datos sin
            eliminarlos. Ya no podrás acceder a ellos desde la aplicación.
          </p>
          <button
            onClick={() => {
              setConfirmText("");
              setConfirmOpen(true);
            }}
            className="flex items-center gap-2 rounded-xl bg-error px-6 py-2.5 text-sm font-semibold text-on-error transition-colors hover:bg-error/90"
          >
            <MaterialIcon name="delete" className="text-[18px]" filled />
            Desactivar cuenta
          </button>
        </section>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>¿Desactivar tu cuenta?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-on-surface-variant">
            Tus sitios, chequeos, ajustes y notificaciones se conservarán
            archivados y dejarán de estar accesibles desde la aplicación.
          </p>
          <div>
            <label className="mb-1 block text-sm font-medium text-on-surface-variant">
              Escribe{" "}
              <span className="font-semibold text-on-surface">
                {user?.email ?? "ELIMINAR"}
              </span>{" "}
              para confirmar
            </label>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              disabled={deleting}
              placeholder={requiredConfirmText}
              className="w-full rounded-lg border border-outline-variant/30 bg-background px-3 py-2 text-sm text-on-surface placeholder:text-outline focus:border-error focus:outline-none focus:ring-1 focus:ring-error"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              onClick={() => setConfirmOpen(false)}
              disabled={deleting}
              className="rounded-xl border border-outline-variant/40 px-6 py-2.5 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container"
            >
              Cancelar
            </button>
            <button
              onClick={deleteAccount}
              disabled={deleting || !canConfirmDelete}
              className="rounded-xl bg-error px-6 py-2.5 text-sm font-semibold text-on-error transition-colors hover:bg-error/90 disabled:opacity-50"
            >
              {deleting ? "Desactivando..." : "Desactivar cuenta"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </DashboardShell>
  );
}