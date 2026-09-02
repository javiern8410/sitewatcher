import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 p-4">
      <div className="w-full max-w-md">
        <h1 className="mb-6 text-center text-2xl font-semibold text-[#1A1C1E]">
          Inicia sesión en SiteWatcher
        </h1>
        <SignIn />
      </div>
    </main>
  );
}
