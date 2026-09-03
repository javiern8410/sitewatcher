import Link from "next/link";
import type { User } from "@clerk/nextjs/server";
import { Show, UserButton } from "@clerk/nextjs";
import { MaterialIcon } from "./material-icon";
import { cn } from "@/lib/utils";

interface DashboardShellProps {
  user: User | null;
  active?: "dashboard" | "deep-dive" | "monitoring" | "alert-logs";
  children: React.ReactNode;
  title?: string;
}

const NAV_ITEMS = [
  { key: "dashboard", label: "Dashboard", icon: "dashboard", href: "/dashboard" },
  { key: "deep-dive", label: "Deep Dive", icon: "analytics", href: "/dashboard" },
  { key: "monitoring", label: "Monitoring", icon: "add_link", href: "/dashboard" },
  { key: "alert-logs", label: "Alert Logs", icon: "history", href: "/dashboard" },
] as const;

export function DashboardShell({
  user,
  active = "dashboard",
  children,
  title = "Site Monitor",
}: DashboardShellProps) {
  return (
    <div className="relative flex min-h-screen overflow-hidden bg-background text-on-background">
      {/* Ambient background */}
      <div className="pointer-events-none fixed inset-0 z-[-1] overflow-hidden">
        <div className="absolute right-[-5%] top-[-10%] h-[40%] w-[40%] rounded-full bg-primary-container/20 blur-[100px]"></div>
        <div className="absolute bottom-[-10%] left-[-5%] h-[50%] w-[50%] rounded-full bg-secondary-container/10 blur-[120px]"></div>
      </div>

      {/* Side NavBar */}
      <nav className="fixed left-0 top-0 z-50 hidden h-screen w-64 flex-col bg-surface-container-low/80 px-4 py-6 shadow-sm backdrop-blur-xl md:flex">
        {/* Brand */}
        <div className="mb-12 px-2">
          <div className="mb-2 flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-primary text-on-primary">
              <MaterialIcon name="monitor_heart" filled />
            </div>
            <h1 className="text-[24px] leading-none font-bold text-primary">
              SiteHealth
            </h1>
          </div>
          <p className="text-sm font-medium text-on-surface-variant opacity-80">
            Pro Monitor
          </p>
        </div>

        {/* Main Navigation */}
        <div className="flex flex-1 flex-col gap-2">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors duration-300",
                active === item.key
                  ? "border-r-2 border-primary bg-primary/5 font-bold text-primary"
                  : "text-on-surface-variant opacity-70 hover:bg-primary/10 hover:text-primary"
              )}
            >
              <MaterialIcon name={item.icon} filled={active === item.key} />
              <span>{item.label}</span>
            </Link>
          ))}
        </div>

        {/* Footer / Utility */}
        <div className="mt-auto flex flex-col gap-4 border-t border-black/5 pt-6">
          <button className="flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-on-primary shadow-sm transition-colors hover:bg-on-primary-container">
            <MaterialIcon name="upgrade" className="text-[18px]" />
            Upgrade Plan
          </button>
          <div className="flex flex-col gap-1">
            <Link
              href="/dashboard"
              className="flex items-center gap-3 rounded-lg px-4 py-2 text-on-surface-variant opacity-70 transition-colors duration-300 hover:bg-primary/10 hover:text-primary"
            >
              <MaterialIcon name="settings" />
              <span className="text-sm font-medium">Settings</span>
            </Link>
            <Link
              href="/dashboard"
              className="flex items-center gap-3 rounded-lg px-4 py-2 text-on-surface-variant opacity-70 transition-colors duration-300 hover:bg-primary/10 hover:text-primary"
            >
              <MaterialIcon name="help_outline" />
              <span className="text-sm font-medium">Support</span>
            </Link>
          </div>
          <Show when="signed-in">
            <div className="mt-2 flex items-center gap-3 px-2">
              <UserButton
                appearance={{
                  elements: {
                    avatarBox: "h-10 w-10 rounded-full border border-surface-variant",
                  },
                }}
              />
              <div className="flex flex-col">
                <span className="text-sm font-medium text-on-surface">
                  {user?.fullName ?? "Administrador"}
                </span>
                <span className="text-xs font-semibold text-outline">
                  {user?.primaryEmailAddress?.emailAddress ?? "admin@sitehealth.com"}
                </span>
              </div>
            </div>
          </Show>
        </div>
      </nav>

      {/* Main Content Wrapper */}
      <div className="flex h-screen flex-1 flex-col overflow-hidden md:ml-64">
        {/* TopNavBar */}
        <header className="sticky top-0 z-40 hidden h-16 items-center justify-between border-b border-black/5 bg-surface/60 px-8 backdrop-blur-2xl md:flex">
          <div className="flex items-center gap-4">
            <h2 className="text-2xl font-semibold font-extrabold text-on-surface">
              {title}
            </h2>
            <nav className="ml-6 flex gap-6">
              <a className="pb-4 pt-4 text-base text-on-surface-variant transition-all hover:text-primary">
                Network
              </a>
              <a className="pb-4 pt-4 text-base text-on-surface-variant transition-all hover:text-primary">
                Domains
              </a>
              <a className="border-b-2 border-primary pb-4 pt-4 text-base font-bold text-primary">
                Global
              </a>
            </nav>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative focus-within:ring-1 focus-within:ring-primary-container">
              <MaterialIcon
                name="search"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-outline"
              />
              <input
                className="w-64 rounded-full border-none bg-surface-container-low py-2 pl-10 pr-4 text-sm text-on-surface focus:ring-0"
                placeholder="Buscar monitores..."
                type="text"
              />
            </div>
            <div className="mx-2 h-6 w-[1px] bg-outline-variant/30"></div>
            <button className="relative rounded-full p-2 text-on-surface-variant transition-colors hover:bg-primary/5 hover:text-primary">
              <MaterialIcon name="notifications" />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full border border-surface bg-error"></span>
            </button>
            <button className="rounded-full p-2 text-on-surface-variant transition-colors hover:bg-primary/5 hover:text-primary">
              <MaterialIcon name="settings" />
            </button>
            <button className="ml-2 rounded-lg bg-primary/10 px-4 py-2 text-sm font-medium font-semibold text-primary transition-colors hover:bg-primary/20">
              Check Status
            </button>
          </div>
        </header>

        {/* Mobile top bar */}
        <header className="flex h-16 items-center justify-between border-b border-black/5 bg-surface/60 px-6 backdrop-blur-2xl md:hidden">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-primary text-on-primary">
              <MaterialIcon name="monitor_heart" filled />
            </div>
            <h2 className="text-2xl font-semibold font-extrabold text-on-surface">
              SiteHealth
            </h2>
          </div>
          <Show when="signed-in">
            <UserButton />
          </Show>
        </header>

        {/* Main Scrollable Canvas */}
        <main className="flex-1 overflow-y-auto p-8">{children}</main>
      </div>
    </div>
  );
}
