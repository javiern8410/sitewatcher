"use client";

import Link from "next/link";
import { useAuth, UserButton, SignInButton } from "@clerk/nextjs";

export function NavActions() {
  const { isSignedIn, isLoaded } = useAuth();

  if (!isLoaded) return null;

  return isSignedIn ? (
    <>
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
    </>
  ) : (
    <>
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
    </>
  );
}