"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MaterialIcon } from "./material-icon";

export function NotificationBell() {
  const [unread, setUnread] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/me/notifications?limit=1")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data && typeof data.unreadCount === "number") {
          setUnread(data.unreadCount);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Link
      href="/dashboard/notifications"
      className="relative rounded-full p-2 text-on-surface-variant transition-colors hover:bg-primary/5 hover:text-primary"
      aria-label="Notificaciones"
    >
      <MaterialIcon name="notifications" />
      {unread !== null && unread > 0 && (
        <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full border border-surface bg-error px-1 text-[10px] font-semibold leading-none text-on-error">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
