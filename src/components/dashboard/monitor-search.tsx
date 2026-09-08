"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { MaterialIcon } from "./material-icon";

export function MonitorSearch() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [q, setQ] = useState(searchParams.get("q") ?? "");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = q.trim();
    router.push(trimmed ? `/dashboard?q=${encodeURIComponent(trimmed)}` : "/dashboard");
  }

  return (
    <form onSubmit={onSubmit} className="relative focus-within:ring-1 focus-within:ring-primary-container">
      <MaterialIcon
        name="search"
        className="absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-outline"
      />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="w-64 rounded-full border-none bg-surface-container-low py-2 pl-10 pr-4 text-sm text-on-surface focus:ring-0"
        placeholder="Buscar monitores..."
        type="text"
      />
    </form>
  );
}