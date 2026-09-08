import Link from "next/link";
import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import { MaterialIcon } from "@/components/dashboard/material-icon";

interface NavbarProps {
  hideActions?: boolean;
}

export function Navbar({ hideActions }: NavbarProps) {
  return (
    <header className="fixed top-0 z-50 w-full bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
      <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-on-primary">
            <MaterialIcon name="pulse_alert" filled className="text-[20px]" />
          </span>
          <span className="text-2xl font-bold tracking-tight text-on-surface">
            SiteHealth
          </span>
        </Link>

        {!hideActions && (
          <>
            <nav className="hidden items-center gap-2 md:flex">
              <Link
                href="/#features"
                className="rounded-lg bg-primary-container px-3 py-2 text-sm font-bold text-on-primary-container transition-colors hover:bg-primary-container/70"
              >
                Funciones
              </Link>
              <Link
                href="/#comunidad"
                className="px-3 py-2 text-sm font-medium text-on-surface-variant transition-colors hover:text-on-surface"
              >
                Comunidad
              </Link>
              <Link
                href="/#planes"
                className="px-3 py-2 text-sm font-medium text-on-surface-variant transition-colors hover:text-on-surface"
              >
                Precios
              </Link>
            </nav>

            <div className="flex items-center gap-4">
              <Show when="signed-in">
                <Link
                  href="/dashboard"
                  className="bg-primary px-4 py-2 text-sm font-medium text-on-primary transition-opacity hover:opacity-90 rounded-lg"
                >
                  Mi dashboard
                </Link>
                <UserButton
                  appearance={{
                    elements: { avatarBox: "h-9 w-9 rounded-full" },
                  }}
                />
              </Show>
              <Show when="signed-out">
                <SignInButton mode="modal">
                  <button className="text-sm font-medium text-on-surface transition-colors hover:text-primary">
                    Iniciar sesión
                  </button>
                </SignInButton>
                <Link
                  href="/#empieza"
                  className="bg-primary px-4 py-2 text-sm font-medium text-on-primary transition-opacity hover:opacity-90 rounded-lg"
                >
                  Empezar
                </Link>
              </Show>
            </div>
          </>
        )}
      </div>
    </header>
  );
}