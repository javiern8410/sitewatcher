import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";

export function Navbar() {
  return (
    <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-lg font-bold text-primary-foreground">
            S
          </span>
          <span className="text-lg font-semibold tracking-tight">SiteWatcher</span>
        </Link>

        <nav className="flex items-center gap-4">
          <Show when="signed-in">
            <Link href="/dashboard">
              <Button variant="outline" size="sm">
                Mi dashboard
              </Button>
            </Link>
            <UserButton />
          </Show>
          <Show when="signed-out">
            <SignInButton mode="modal">
              <Button variant="ghost" size="sm">
                Iniciar sesión
              </Button>
            </SignInButton>
            <SignUpButton mode="modal">
              <Button size="sm">Registrarse</Button>
            </SignUpButton>
          </Show>
        </nav>
      </div>
    </header>
  );
}
