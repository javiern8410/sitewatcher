import Link from "next/link";
import { Navbar } from "@/components/landing/navbar";
import { AddSiteForm } from "@/components/landing/add-site-form";
import { MaterialIcon } from "@/components/dashboard/material-icon";
import { getPublicSites } from "@/application/site-service";
import { formatUptime, formatMs } from "@/domain/utils";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const publicSites = await getPublicSites();

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-background text-on-background">
      {/* Ambient glows */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute left-[-10%] top-[-10%] h-[50%] w-[50%] rounded-full bg-primary-container/20 blur-[120px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] h-[40%] w-[40%] rounded-full bg-secondary-container/10 blur-[100px]"></div>
      </div>

      <Navbar />

      <main className="flex-1 pb-16">
        {/* Hero */}
        <section className="mx-auto w-full max-w-[1440px] px-6 pb-8 pt-16 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <h1 className="text-4xl font-bold tracking-tight text-on-surface sm:text-6xl">
              Monitorea la disponibilidad de tu sitio web
            </h1>
            <p className="mt-6 text-lg leading-8 text-on-surface-variant">
              Agrega la URL de tu sitio y obtén un dashboard con gráficos de status de
              disponibilidad, estilo Nagios pero más moderno.
            </p>
          </div>
        </section>

        {/* Configure / Add Site */}
        <section className="mx-auto w-full max-w-[1200px] px-6 lg:px-8">
          <div className="glass-panel rounded-xl p-6 lg:p-8">
            <div className="mb-4 flex items-center gap-2 border-b border-surface-variant pb-2">
              <MaterialIcon name="rocket_launch" className="text-primary" />
              <h2 className="text-2xl font-semibold text-on-surface">
                Empezar a monitorear
              </h2>
            </div>
            <AddSiteForm isAuthenticated={false} />
            <p className="mt-4 text-center text-xs text-on-surface-variant">
              Sin registrarte, tu dashboard será{" "}
              <span className="font-medium">público</span> en{" "}
              <code className="rounded bg-surface-container px-1">/public/&#123;uuid&#125;</code>.
              El registro caducará a las 24 horas.{" "}
              <Link href="/sign-up" className="text-primary underline">
                Regístrate
              </Link>{" "}
              para tener un dashboard privado.
            </p>
          </div>
        </section>

        {/* Community monitors */}
        <section className="mx-auto w-full max-w-[1440px] px-6 pt-16 lg:px-8">
          <h2 className="text-3xl font-semibold tracking-[-0.01em] text-on-surface">
            Sitios monitoreados en la comunidad
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {publicSites.map((site, idx) => (
              <Link
                key={site.id}
                href={`/public/${site.id}`}
                className="glass-card flex cursor-pointer flex-col gap-4 rounded-xl p-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-black/5 bg-surface shadow-sm">
                      <MaterialIcon
                        name="language"
                        className={idx % 2 === 0 ? "text-primary" : "text-secondary"}
                      />
                    </div>
                    <div className="min-w-0">
                      <h4 className="truncate text-sm font-semibold text-on-surface">
                        {site.name ?? site.url}
                      </h4>
                      <span className="truncate text-xs text-outline">{site.url}</span>
                    </div>
                  </div>
                  <span className="rounded bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">
                    {formatUptime(site.uptime)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-outline">
                  <span>RMS: {formatMs(site.avgResponseMs)}</span>
                  <span>{site.totalChecks} chequeos</span>
                </div>
              </Link>
            ))}
            {publicSites.length === 0 && (
              <p className="col-span-full text-center text-on-surface-variant">
                Aún no hay sitios monitoreados. ¡Sé el primero!
              </p>
            )}
          </div>
        </section>

        {/* Plans */}
        <section id="planes" className="mx-auto w-full max-w-[1440px] px-6 pt-16 lg:px-8">
          <h2 className="text-3xl font-semibold tracking-[-0.01em] text-on-surface">
            Planes
          </h2>
          <p className="mt-2 text-on-surface-variant">
            Empieza gratis, escala cuando lo necesites.
          </p>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`glass-card rounded-2xl p-6 ${
                  plan.highlighted
                    ? "border border-primary bg-primary/[0.03] shadow-lg"
                    : ""
                }`}
              >
                <h3 className="font-semibold text-on-surface">{plan.name}</h3>
                <p className="mt-2 text-3xl font-bold text-on-surface">
                  €{plan.price}
                  <span className="text-base font-normal text-on-surface-variant">
                    /mes
                  </span>
                </p>
                <ul className="mt-4 space-y-2 text-sm text-on-surface-variant">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2">
                      <MaterialIcon
                        name="check_circle"
                        className="text-[16px] text-primary"
                      />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

const plans = [
  {
    name: "Gratis",
    price: "0",
    highlighted: false,
    features: [
      "3 sitios monitoreados",
      "Chequeos cada 5 minutos",
      "Dashboard público",
      "Historial de 7 días",
    ],
  },
  {
    name: "Pro",
    price: "9",
    highlighted: true,
    features: [
      "15 sitios monitoreados",
      "Chequeos cada 5 minutos",
      "Historial de 30 días",
      "Alertas por email",
      "Status page pública",
    ],
  },
  {
    name: "Premium",
    price: "19",
    highlighted: false,
    features: [
      "Sitios ilimitados",
      "Chequeos cada minuto",
      "Historial de 90 días",
      "Alertas por email y webhook",
      "Monitoreo multi-región",
    ],
  },
];
