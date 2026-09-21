"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { toast } from "sonner";
import { MaterialIcon } from "@/components/dashboard/material-icon";

function makeChallenge() {
  const a = Math.floor(Math.random() * 9) + 1;
  const b = Math.floor(Math.random() * 9) + 1;
  return { a, b };
}

const DEFAULT_INTERVAL_MINUTES = 15;

export function StartForm() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [challenge, setChallenge] = useState<null | { a: number; b: number }>(
    null,
  );
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const router = useRouter();
  const { userId, isLoaded } = useAuth();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;

    if (!challenge) {
      setChallenge(makeChallenge());
      setCaptchaAnswer("");
      return;
    }

    if (Number(captchaAnswer) !== challenge.a + challenge.b) {
      toast.error("Captcha incorrecto, prueba de nuevo");
      setChallenge(makeChallenge());
      setCaptchaAnswer("");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/sites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: url.trim(),
          name: null,
          intervalMinutes: DEFAULT_INTERVAL_MINUTES,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "No se pudo agregar el sitio");
        return;
      }

      if (data.duplicate) {
        toast.info(
          "Este sitio ya estaba en la comunidad, abriendo su página pública",
        );
      } else {
        toast.success("Sitio agregado correctamente");
      }
      if (isLoaded && userId) {
        router.push(`/dashboard/${data.id}`);
      } else {
        setTimeout(() => {
          router.push(`/public/${data.id}`);
        }, 800);
      }
      setUrl("");
      setCaptchaAnswer("");
    } catch {
      toast.error("Error de conexión");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto flex max-w-md flex-col gap-3"
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          inputMode="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onFocus={() => {
            if (!challenge) setChallenge(makeChallenge());
          }}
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
      </div>
      <div className="flex items-center justify-between gap-2 rounded-xl border border-surface-variant bg-surface-container-low px-4 py-2.5">
        <div className="flex items-center gap-2 text-sm text-on-surface-variant">
          <MaterialIcon name="shield" className="text-primary" />
          <span aria-hidden="true">
            ¿Cuánto es{" "}
            <span className="font-semibold text-on-surface">
              {challenge?.a ?? "?"} + {challenge?.b ?? "?"}
            </span>
            ?
          </span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={captchaAnswer}
            onChange={(e) =>
              setCaptchaAnswer(e.target.value.replace(/\D/g, ""))
            }
            placeholder="Resultado"
            aria-label="Respuesta del captcha"
            className="w-24 rounded-lg border border-surface-variant bg-surface-container-lowest px-3 py-1.5 text-center text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <button
            type="button"
            onClick={() => {
              setChallenge(makeChallenge());
              setCaptchaAnswer("");
            }}
            aria-label="Nueva pregunta"
            className="rounded-lg border border-surface-variant p-1.5 text-on-surface-variant transition-colors hover:border-primary hover:text-primary"
          >
            <MaterialIcon name="refresh" className="text-[18px]" />
          </button>
        </div>
      </div>
    </form>
  );
}
