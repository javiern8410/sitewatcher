"use client";

import { useState } from "react";
import { toast } from "sonner";
import Link from "next/link";
import { DashboardShell } from "./shell";
import { MaterialIcon } from "./material-icon";
import type { NotificationItem } from "@/application/notifications-service";
import type { DashboardUser } from "./get-user";

interface NotificationsDashboardProps {
  user: DashboardUser | null;
  items: NotificationItem[];
  unreadCount: number;
}

export function NotificationsDashboard({
  user,
  items,
  unreadCount,
}: NotificationsDashboardProps) {
  const [notifications, setNotifications] = useState(items);
  const [unreadOnly, setUnreadCount] = useState(unreadCount);
  const [marking, setMarking] = useState(false);

  async function markAllRead() {
    setMarking(true);
    try {
      const res = await fetch("/api/me/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        toast.error("No se pudieron marcar las notificaciones");
        return;
      }
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, readAt: new Date() }))
      );
      setUnreadCount(0);
      toast.success("Notificaciones marcadas como leídas");
    } catch {
      toast.error("Error de conexión");
    } finally {
      setMarking(false);
    }
  }

  return (
    <DashboardShell user={user} active="dashboard" title="Notificaciones">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-semibold tracking-[-0.01em] text-on-surface">
              Notificaciones
            </h2>
            {unreadOnly > 0 && (
              <p className="mt-1 text-sm text-on-surface-variant">
                {unreadOnly} sin leer
              </p>
            )}
          </div>
          {unreadOnly > 0 && (
            <button
              onClick={markAllRead}
              disabled={marking}
              className="rounded-xl border border-outline-variant/40 px-4 py-2 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
            >
              Marcar todo leído
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <div className="rounded-2xl border border-white/60 bg-surface-container-lowest p-12 text-center shadow-sm">
            <MaterialIcon
              name="notifications_none"
              className="mx-auto mb-4 text-[48px] text-outline"
            />
            <p className="text-on-surface-variant">
              No tienes notificaciones por ahora.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`rounded-xl border p-4 transition-shadow hover:shadow-sm ${
                  n.readAt
                    ? "border-white/60 bg-surface-container-lowest"
                    : "border-primary/20 bg-primary/[0.03]"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      n.kind === "alert"
                        ? "bg-error/10 text-error"
                        : "bg-primary-container/40 text-primary"
                    }`}
                  >
                    <MaterialIcon
                      name={
                        n.kind === "alert"
                          ? "warning"
                          : "info"
                      }
                      className="text-[18px]"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-semibold text-on-surface">
                        {n.title}
                      </h4>
                      {!n.readAt && (
                        <span className="h-2 w-2 rounded-full bg-primary" />
                      )}
                    </div>
                    {n.body && (
                      <p className="mt-1 text-sm text-on-surface-variant">
                        {n.body}
                      </p>
                    )}
                    <div className="mt-2 flex items-center gap-3">
                      <span className="text-xs text-outline">
                        {new Date(n.createdAt).toLocaleDateString("es-ES", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      {n.link && (
                        <Link
                          href={n.link}
                          className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                        >
                          Ver más
                          <MaterialIcon
                            name="chevron_right"
                            className="text-[14px]"
                          />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}