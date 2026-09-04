"use client";

import { useState } from "react";
import Image from "next/image";
import { MaterialIcon } from "./material-icon";

interface SitePreviewProps {
  siteId: string;
  title: string | null;
  description: string | null;
  ogImage: string | null;
  favicon: string | null;
  url: string;
  updatedAt: Date | null;
  hasPreview: boolean;
}

export default function SitePreview({
  siteId,
  title,
  description,
  ogImage,
  favicon,
  url,
  updatedAt,
  hasPreview,
}: SitePreviewProps) {
  const [running, setRunning] = useState(false);

  const refresh = async () => {
    setRunning(true);
    try {
      const res = await fetch(`/api/previews/${siteId}`, { method: "POST" });
      const json = await res.json();
      if (res.status === 200) {
        window.location.reload();
      } else if (json.error) {
        alert(json.error);
      }
    } finally {
      setRunning(false);
    }
  };

  const displayTitle =
    title ?? new URL(url).hostname.replace(/^www\./, "");

  return (
    <div className="glass-panel overflow-hidden rounded-xl">
      <div className="flex items-center gap-4 p-4">
        {/* Thumbnail */}
        <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border border-outline-variant/20 bg-surface-container">
          {ogImage ? (
            <Image
              src={ogImage}
              alt=""
              fill
              sizes="96px"
              className="object-cover"
              unoptimized
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-on-surface-variant">
              <MaterialIcon name="image" className="text-lg" />
            </div>
          )}
        </div>

        {/* Meta */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {favicon ? (
              <div className="relative h-4 w-4 shrink-0 overflow-hidden rounded-sm">
                <Image
                  src={favicon}
                  alt=""
                  fill
                  sizes="16px"
                  className="object-contain"
                  unoptimized
                />
              </div>
            ) : (
              <MaterialIcon name="language" className="text-sm text-on-surface-variant" />
            )}
            <h4 className="truncate text-sm font-semibold text-on-surface">
              {displayTitle}
            </h4>
          </div>
          <p className="mt-0.5 line-clamp-1 text-xs text-on-surface-variant/70">
            {description ?? url}
          </p>
        </div>

        {/* Actions */}
        {hasPreview && (
          <button
            onClick={refresh}
            disabled={running}
            title="Actualizar vista previa"
            className="ml-1 flex shrink-0 items-center gap-1.5 rounded-lg border border-outline-variant/40 px-2.5 py-1.5 text-xs font-medium text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
          >
            <MaterialIcon
              name={running ? "sync" : "refresh"}
              className="text-sm"
            />
            <span className="hidden sm:inline">
              {running ? "Actualizando…" : "Actualizar"}
            </span>
          </button>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-outline-variant/10 px-4 py-2">
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-w-0 items-center gap-1 truncate text-xs text-on-surface-variant/60 hover:text-primary"
        >
          <MaterialIcon name="link" className="text-xs shrink-0" />
          <span className="truncate">{url}</span>
        </a>
          {updatedAt && (
          <span className="ml-2 shrink-0 text-[11px] text-on-surface-variant/40">
            {new Date(updatedAt).toLocaleDateString("es-ES", {
              day: "2-digit",
              month: "short",
            })}
          </span>
        )}
      </div>
    </div>
  );
}
