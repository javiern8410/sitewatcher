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
      if (json.ogImage !== undefined || json.error || res.status === 200) {
        if (res.status === 200) {
          window.location.reload();
        } else if (json.error) {
          alert(json.error);
        }
      }
    } finally {
      setRunning(false);
    }
  };

  const displayTitle =
    title ?? new URL(url).hostname.replace(/^www\./, "");
  const updated = updatedAt;

  return (
    <div className="glass-panel overflow-hidden rounded-xl">
      <div className="flex items-center justify-between border-b border-outline-variant/20 p-6">
        <div>
          <h3 className="text-lg font-semibold text-on-surface">
            Vista previa
          </h3>
          <p className="text-xs text-on-surface-variant/60">
            OpenGraph del sitio
          </p>
        </div>
        {hasPreview && (
          <button
            onClick={refresh}
            disabled={running}
            className="flex items-center gap-2 rounded-lg border border-outline-variant/40 px-4 py-2 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container disabled:opacity-60"
          >
            <MaterialIcon name={running ? "sync" : "image"} className="text-sm" />
            {running ? "Actualizando…" : "Actualizar"}
          </button>
        )}
      </div>

      {ogImage ? (
        <div className="relative aspect-[16/9] w-full bg-surface-container">
          <Image
            src={ogImage}
            alt=""
            fill
            sizes="(max-width: 768px) 100vw, 60vw"
            className="object-cover"
            unoptimized
          />
        </div>
      ) : (
        <div className="flex aspect-[16/9] w-full items-center justify-center bg-surface-container text-on-surface-variant">
          <MaterialIcon name="image" className="text-4xl" />
        </div>
      )}

      <div className="flex items-start gap-4 p-6">
        {favicon && (
          <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-outline-variant/30 bg-surface-container">
            <Image
              src={favicon}
              alt=""
              fill
              sizes="40px"
              className="object-cover"
              unoptimized
            />
          </div>
        )}
        <div className="min-w-0">
          <h4 className="truncate text-base font-semibold text-on-surface">
            {displayTitle}
          </h4>
          {description && (
            <p className="mt-1 line-clamp-2 text-sm text-on-surface-variant">
              {description}
            </p>
          )}
          <p className="mt-2 flex items-center gap-1 truncate text-xs text-on-surface-variant/70">
            <MaterialIcon name="link" className="text-xs" />
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="truncate hover:text-primary"
            >
              {url}
            </a>
          </p>
          {updated && (
            <p className="mt-1 text-xs text-on-surface-variant/50">
              Actualizado:{" "}
              {new Date(updated).toLocaleDateString("es-ES", {
                day: "2-digit",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
