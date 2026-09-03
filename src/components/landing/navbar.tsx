import Link from "next/link";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { MaterialIcon } from "@/components/dashboard/material-icon";

interface NavbarProps {
  hideActions?: boolean;
}

export function Navbar({ hideActions }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-black/5 bg-surface/60 backdrop-blur-2xl">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded bg-primary text-on-primary">
            <MaterialIcon name="monitor_heart" filled />
          </span>
          <span className="text-[24px] font-bold tracking-tight text-primary">
            SiteHealth
          </span>
        </Link>

        {!hideActions && (
          <nav className="flex items-center gap-4">
            <Show when="signed-in">
              <Link
                href="/dashboard"
                className="rounded-lg bg-primary/10 px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/20"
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
                <button className="px-3 py-2 text-sm font-medium text-on-surface-variant transition-colors hover:text-primary">
                  Iniciar sesión
                </button>
              </SignInButton>
              <SignUpButton mode="modal">
                <button className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-on-primary shadow-sm transition-colors hover:bg-on-primary-container">
                  Registrarse
                </button>
              </SignUpButton>
            </Show>
          </nav>
        )}
      </div>
    </header>
  );
}
