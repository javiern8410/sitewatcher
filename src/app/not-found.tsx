import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "404 - Página no encontrada",
};

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 p-4">
      <div className="text-center">
        <h1 className="text-6xl font-bold text-[#1A1C1E]">404</h1>
        <p className="mt-4 text-muted-foreground">
          La página que buscas no existe o no tienes acceso.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block text-sm font-medium text-primary underline"
        >
          Volver al inicio
        </Link>
      </div>
    </main>
  );
}
