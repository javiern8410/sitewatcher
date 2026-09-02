"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface AddSiteFormProps {
  isAuthenticated: boolean;
}

export function AddSiteForm({ isAuthenticated }: AddSiteFormProps) {
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;

    setLoading(true);
    try {
      const res = await fetch("/api/sites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), name: name.trim() || null }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Error al agregar el sitio");
        return;
      }

      toast.success("Sitio agregado correctamente");
      setUrl("");
      setName("");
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

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="site-name">Nombre (opcional)</Label>
        <Input
          id="site-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Mi sitio web"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="site-url">URL del sitio</Label>
        <Input
          id="site-url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://mi-sitio.com"
          type="url"
          required
        />
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Agregando..." : "Empezar a monitorear"}
      </Button>
    </form>
  );
}
