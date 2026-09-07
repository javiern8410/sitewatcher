"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { toast } from "sonner";
import { MaterialIcon } from "@/components/dashboard/material-icon";

export function StartForm() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { userId, isLoaded } = useAuth();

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
          name: null,
          intervalMinutes: 5,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "No se pudo agregar el sitio");
        return;
      }

      toast.success("Sitio agregado correctamente");
      if (isLoaded && userId) {
        router.push(`/dashboard/${data.id}`);
      } else {
        setTimeout(() => {
          router.push(`/public/${data.id}`);
        }, 800);
      }
      setUrl("");
    } catch {
      toast.error("Error de conexión");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto flex max-w-md flex-col gap-3 sm:flex-row"
    >
      <input
        type="text"
        inputMode="url"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="Introduce la URL de tu sitio"
        aria-label="URL de tu sitio"
        className="flex-1 rounded-xl border border-transparent bg-surface-container-low px-4 py-3.5 text-base text-on-surface placeholder:text-outline focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary"
      />
      <button
        type="submit"
        disabled={loading}
        className="flex items-center justify-center gap-2 rounded-xl bg-primary px-8 py-3.5 text-sm font-medium text-on-primary shadow-[0_10px_20px_rgba(0,107,95,0.2)] transition-all hover:bg-primary/90 disabled:opacity-60"
      >
        {loading ? "Creando…" : "Empezar a monitorear"}
        {!loading && (
          <MaterialIcon name="arrow_forward" filled className="text-[18px]" />
        )}
      </button>
    </form>
  );
}