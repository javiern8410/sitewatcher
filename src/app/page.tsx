import { auth } from "@clerk/nextjs/server";
import {
  getPublicSites,
  getSitesByUserId,
  getRecentChecksByUser,
  getRecentPublicChecks,
} from "@/application/site-service";
import { getDashboardUser } from "@/components/dashboard/get-user";
import { Navbar } from "@/components/landing/navbar";
import { StartForm } from "@/components/landing/start-form";
import { LandingDashboardSummary } from "@/components/landing/dashboard-summary";
import { MaterialIcon } from "@/components/dashboard/material-icon";
import type { PublicCheckFeed } from "@/application/site-service";
import { formatUptime, formatMs, timeAgo } from "@/domain/utils";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const { userId } = await auth();
  const signedIn = Boolean(userId);

  const [publicSites, recentChecks, user, sites, checks] = await Promise.all([
    getPublicSites(),
    getRecentPublicChecks(6),
    signedIn ? getDashboardUser() : Promise.resolve(null),
    signedIn && userId ? getSitesByUserId(userId) : Promise.resolve([]),
    signedIn && userId ? getRecentChecksByUser(userId, 30) : Promise.resolve([]),
  ]);

  const activeSites = sites.filter((s) => s.uptime >= 0);
  const avgUptime =
    activeSites.length > 0
      ? activeSites.reduce((sum, s) => sum + s.uptime, 0) / activeSites.length
      : 100;
  const alertCount = checks.filter((c) => c.status !== "ok").length;

  const communityUptime =
    publicSites.length > 0
      ? publicSites.reduce((sum, s) => sum + s.uptime, 0) / publicSites.length
      : 100;
  const communityChecks = publicSites.reduce((sum, s) => sum + s.totalChecks, 0);
  const nf = new Intl.NumberFormat("es-ES");

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-surface text-on-surface">
      <Navbar />

      <main className="w-full flex-1 pt-20">
        {/* Hero */}
        <section className="relative mx-auto w-full max-w-[1440px] overflow-hidden px-6 pb-24 pt-12 lg:px-8">
          <div className="pointer-events-none absolute left-1/2 top-1/4 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary-container/20 blur-[120px]"></div>
          <div className="relative z-10 grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            {/* Left: copy & CTAs */}
            <div className="flex flex-col items-start text-left lg:col-span-6">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-primary-container/30 px-3 py-1.5 text-xs font-semibold text-on-primary-container shadow-sm backdrop-blur-md">
                <MaterialIcon name="verified" filled className="text-[16px]" />
                {signedIn
                  ? "Tu monitoreo en tiempo real"
                  : "Monitoreo inteligente de infraestructura"}
              </div>
              <h1 className="mb-6 text-4xl font-bold tracking-tight text-on-surface sm:text-[48px] sm:leading-[56px]">
                {signedIn ? (
                  <>
                    Hola{user?.firstName ? `, ${user.firstName}` : ""}
                  </>
                ) : (
                  "Monitorea el uptime y el rendimiento de tu sitio"
                )}
              </h1>
              <p className="mb-8 max-w-xl text-lg leading-8 text-on-surface-variant">
                {signedIn
                  ? sites.length === 0
                    ? "Aún no tienes sitios monitoreados. Agrega tu primer monitor y empieza a vigilar su disponibilidad en minutos."
                    : `Tienes ${sites.length} sitio${sites.length !== 1 ? "s" : ""} bajo control, con un uptime promedio del ${Math.round(avgUptime)}% y ${alertCount} alerta${alertCount !== 1 ? "s" : ""} reciente${alertCount !== 1 ? "s" : ""}.`
                  : "Detecta caídas antes que tus usuarios. Chequeos de estado frecuentes, alertas automáticas y métricas Core Web Vitals, con una vista calmada y clara."}
              </p>
              <div className="flex w-full flex-wrap items-center gap-4 sm:w-auto">
                <a
                  href={signedIn ? "/dashboard" : "#empieza"}
                  className="flex items-center gap-2 rounded-xl bg-primary px-8 py-4 text-sm font-medium text-on-primary shadow-[0_10px_30px_rgba(0,107,95,0.2)] transition-all hover:scale-[1.02] hover:bg-primary/90"
                >
                  <span>{signedIn ? "Ir a mi dashboard" : "Empezar a monitorear gratis"}</span>
                  <MaterialIcon name="arrow_forward" filled className="text-[18px]" />
                </a>
                <a
                  href={signedIn ? "/dashboard/new" : "#comunidad"}
                  className="flex items-center gap-2 rounded-xl bg-surface-container px-8 py-4 text-sm font-medium text-on-surface transition-all hover:bg-surface-container-high"
                >
                  <MaterialIcon
                    name={signedIn ? "add" : "play_circle"}
                    filled={!signedIn}
                    className="text-[18px]"
                  />
                  <span>{signedIn ? "Agregar monitor" : "Explorar demo en vivo"}</span>
                </a>
              </div>
              {!signedIn && (
                <div className="mt-10 flex items-center gap-6 text-xs text-on-surface-variant">
                  <div className="flex items-center gap-2">
                    <MaterialIcon name="check_circle" className="text-[18px] text-primary" />
                    <span>Sin tarjeta de crédito</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MaterialIcon name="check_circle" className="text-[18px] text-primary" />
                    <span>Configuración en 2 minutos</span>
                  </div>
                </div>
              )}
            </div>

            {/* Right: preview card */}
            <div className="w-full lg:col-span-6">
              <div className="relative rounded-2xl border border-white/40 bg-surface-container-lowest/80 p-6 shadow-[0_20px_50px_rgba(0,0,0,0.06)] backdrop-blur-2xl md:p-8">
                <div className="mb-6 flex items-center justify-between border-b border-surface-container pb-6">
                  <div className="flex items-center gap-3">
                    <div className="h-3 w-3 animate-pulse rounded-full bg-primary"></div>
                    <div>
                      <h3 className="text-sm font-semibold text-on-surface">
                        Estado global del clúster
                      </h3>
                      <p className="text-xs text-on-surface-variant">
                        Las 24 regiones operativas
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-primary-container/40 px-3 py-1 text-xs font-bold text-on-primary-container">
                    Disponibilidad 99.99%
                  </span>
                </div>

                <div className="mb-6 space-y-4">
                  <div className="flex justify-between text-xs">
                    <span className="text-on-surface-variant">
                      Tendencia de respuesta (últimos 60 min)
                    </span>
                    <span className="font-bold text-primary">Media: 38 ms</span>
                  </div>
                  <div className="relative flex h-32 w-full items-end overflow-hidden rounded-xl bg-surface-container-low p-4">
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-primary-container/20 to-transparent"></div>
                    <svg
                      className="relative h-full w-full overflow-visible"
                      preserveAspectRatio="none"
                      viewBox="0 0 400 100"
                    >
                      <path
                        className="text-primary"
                        d="M0,70 Q50,40 100,55 T200,25 T300,45 T400,15"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                      />
                      <path
                        className="text-primary-container opacity-20"
                        d="M0,70 Q50,40 100,55 T200,25 T300,45 T400,15 L400,100 L0,100 Z"
                        fill="currentColor"
                      />
                    </svg>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {regions.map((r) => (
                    <div
                      key={r.name}
                      className="flex items-center justify-between rounded-xl bg-surface-container-low p-3"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{r.flag}</span>
                        <span className="text-sm text-on-surface">{r.name}</span>
                      </div>
                      <span className="text-xs font-semibold text-primary">{r.ms}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {signedIn ? (
          <LandingDashboardSummary sites={sites} checks={checks} />
        ) : (
          <>
            {/* Metrics bar */}
            <section className="bg-surface-container-low px-6 py-12 lg:px-8">
              <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-8 text-center md:grid-cols-3">
                <MetricCard
                  value={`${communityUptime.toFixed(2)}%`}
                  label="Disponibilidad de la comunidad"
                />
                <MetricCard
                  value={nf.format(publicSites.length)}
                  label="Sitios públicos monitoreados"
                />
                <MetricCard
                  value={nf.format(communityChecks)}
                  label="Chequeos en las últimas 24 h"
                />
              </div>
            </section>

            {/* Features */}
            <section id="features" className="mx-auto w-full max-w-[1440px] scroll-mt-24 px-6 py-24 lg:px-8">
              <div className="mx-auto mb-16 max-w-2xl text-center">
                <h2 className="mb-4 text-3xl font-semibold tracking-[-0.01em] text-on-surface">
                  Ingeniería para máxima fiabilidad
                </h2>
                <p className="text-lg text-on-surface-variant">
                  Todo lo que necesitas para mantener tu infraestructura sana, segura y
                  rápida.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
                {features.map((f) => (
                  <FeatureCard key={f.title} {...f} />
                ))}
              </div>
            </section>

            {/* Live telemetry */}
            <section className="bg-surface-container-low px-6 py-20 lg:px-8">
              <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-12 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-primary-container/40 px-3 py-1.5 text-xs font-semibold text-on-primary-container">
                    <MaterialIcon name="bolt" className="text-[16px]" />
                    Telemetría en vivo
                  </div>
                  <h2 className="mb-6 text-3xl font-semibold tracking-[-0.01em] text-on-surface">
                    Chequeos en tiempo real y análisis de tendencias
                  </h2>
                  <p className="mb-6 text-lg leading-8 text-on-surface-variant">
                    Mira cómo fluye la telemetría de los sitios públicos de la comunidad.
                    Nuestro motor comprueba los endpoints cada pocos minutos y deja
                    gráficos de respuesta listos al instante.
                  </p>
                  <ul className="mb-8 space-y-4 text-base text-on-surface">
                    {[
                      "Cero configuración de código requerida",
                      "Supervisión avanzada del handshake SSL",
                      "Validación de códigos de estado HTTP",
                    ].map((item) => (
                      <li key={item} className="flex items-center gap-3">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-container text-xs font-bold text-primary">
                          <MaterialIcon name="done" className="text-[14px]" />
                        </span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-7">
                  <LiveFeed checks={recentChecks} />
                </div>
              </div>
            </section>

            {/* Community monitors */}
            <section id="comunidad" className="mx-auto w-full max-w-[1440px] scroll-mt-24 px-6 py-24 lg:px-8">
              <h2 className="text-3xl font-semibold tracking-[-0.01em] text-on-surface">
                Sitios monitoreados en la comunidad
              </h2>
              <p className="mt-2 text-on-surface-variant">
                Status pages públicas de la comunidad. Explora proyectos y el estado de sus
                servicios, o comparte la tuya.
              </p>
              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {publicSites.map((site, idx) => (
                  <a
                    key={site.id}
                    href={`/public/${site.id}`}
                    className="flex cursor-pointer flex-col gap-4 rounded-xl border border-white/60 bg-surface-container-lowest p-4 shadow-sm transition-all hover:shadow-md"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-container shadow-sm">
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
                      <span className="rounded bg-primary-container/40 px-2 py-1 text-xs font-semibold text-on-primary-container">
                        {formatUptime(site.uptime)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-outline">
                      <span>RMS: {formatMs(site.avgResponseMs)}</span>
                      <span>{site.totalChecks} chequeos</span>
                    </div>
                  </a>
                ))}
                {publicSites.length === 0 && (
                  <p className="col-span-full text-center text-on-surface-variant">
                    Aún no hay sitios monitoreados. ¡Sé el primero!
                  </p>
                )}
              </div>
            </section>

            {/* Plans */}
            <section id="planes" className="mx-auto w-full max-w-[1440px] scroll-mt-24 px-6 py-24 lg:px-8">
              <h2 className="text-center text-3xl font-semibold tracking-[-0.01em] text-on-surface">
                Planes
              </h2>
              <p className="mt-2 text-center text-on-surface-variant">
                Empieza gratis, escala cuando lo necesites.
              </p>
              <div className="mx-auto mt-8 grid max-w-5xl gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {plans.map((plan) => (
                  <div
                    key={plan.name}
                    className={`rounded-2xl p-6 shadow-sm transition-shadow hover:shadow-md ${
                      plan.highlighted
                        ? "border border-primary bg-primary/[0.03] shadow-lg"
                        : "border border-white/60 bg-surface-container-lowest"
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

            {/* Conversion CTA */}
            <section
              id="empieza"
              className="relative mx-auto w-full max-w-[1440px] scroll-mt-24 overflow-hidden px-6 pb-24 text-center lg:px-8"
            >
              <div className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-br from-primary-container/10 via-transparent to-primary-container/20"></div>
              <div className="relative z-10 mx-auto max-w-3xl rounded-3xl border border-white bg-surface-container-lowest p-12 shadow-[0_20px_60px_rgba(0,0,0,0.05)]">
                <h2 className="mb-4 text-3xl font-semibold tracking-[-0.01em] text-on-surface">
                  ¿Listo para garantizar el 100% de uptime?
                </h2>
                <p className="mb-8 text-lg text-on-surface-variant">
                  Agrega la URL de tu sitio y obtén un dashboard con el estado de tu
                  disponibilidad al instante.
                </p>
                <StartForm />
                <p className="mt-4 text-xs text-on-surface-variant">
                  Sin tarjeta de crédito • Configuración en 2 minutos
                </p>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="bg-surface-container-low py-12">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-4 px-6 text-sm text-on-surface-variant md:flex-row lg:px-8">
          <div className="flex items-center gap-2">
            <MaterialIcon name="pulse_alert" filled className="text-[24px] text-primary" />
            <span>© 2026 SiteHealth. Todos los derechos reservados.</span>
          </div>
          <div className="flex gap-6">
            <a href="#" className="transition-colors hover:text-on-surface">
              Política de privacidad
            </a>
            <a href="#" className="transition-colors hover:text-on-surface">
              Términos del servicio
            </a>
            <a href="#" className="transition-colors hover:text-on-surface">
              Seguridad
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

const regions = [
  { flag: "🇺🇸", name: "US East (N. Virginia)", ms: "24 ms" },
  { flag: "🇩🇪", name: "EU Central (Frankfurt)", ms: "31 ms" },
  { flag: "🇯🇵", name: "AP East (Tokyo)", ms: "45 ms" },
  { flag: "🇦🇺", name: "AP South (Sydney)", ms: "48 ms" },
];

const features = [
  {
    icon: "monitor_heart",
    title: "Chequeos de disponibilidad",
    description:
      "Comprueba el estado HTTP de tus endpoints cada pocos minutos y detecta caídas o respuestas lentas al instante.",
    linkLabel: "Ver comunidad",
    href: "#comunidad",
  },
  {
    icon: "notifications_active",
    title: "Alertas automáticas",
    description:
      "Marca incidentes en cuanto un sitio deja de responder o supera los umbrales de latencia.",
    linkLabel: "Ver alertas",
    href: "/dashboard/alerts",
  },
  {
    icon: "lock_reset",
    title: "Certificados SSL",
    description:
      "Supervisa la validez y la caducidad de tus certificados TLS para no quedarte fuera por descuido.",
    linkLabel: "Ver estado SSL",
    href: "#comunidad",
  },
  {
    icon: "speed",
    title: "Core Web Vitals",
    description:
      "Auditorías de rendimiento, accesibilidad y SEO con métricas de Lighthouse.",
    linkLabel: "Consultar métricas",
    href: "#comunidad",
  },
];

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

function MetricCard({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl border border-white/60 bg-surface-container-lowest p-8 text-center shadow-sm">
      <div className="mb-2 text-[48px] font-bold leading-[56px] tracking-[-0.02em] text-primary">
        {value}
      </div>
      <div className="text-sm font-semibold uppercase tracking-wider text-on-surface-variant">
        {label}
      </div>
    </div>
  );
}

function FeatureCard(props: {
  icon: string;
  title: string;
  description: string;
  linkLabel: string;
  href: string;
}) {
  return (
    <a
      href={props.href}
      className="flex flex-col justify-between rounded-2xl border border-white/80 bg-surface-container-lowest p-8 shadow-sm transition-shadow hover:shadow-md"
    >
      <div>
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
          <MaterialIcon name={props.icon} className="text-[24px]" />
        </div>
        <h3 className="mb-3 text-xl font-semibold text-on-surface">{props.title}</h3>
        <p className="text-base text-on-surface-variant">{props.description}</p>
      </div>
      <div className="mt-6 flex items-center gap-1 border-t border-surface-container pt-4 text-sm font-semibold text-primary">
        <span>{props.linkLabel}</span>
        <MaterialIcon name="chevron_right" className="text-[16px]" />
      </div>
    </a>
  );
}

function LiveFeed({ checks }: { checks: PublicCheckFeed[] }) {
  return (
    <div className="rounded-2xl border border-white/80 bg-surface-container-lowest p-6 shadow-xl">
      <div className="mb-4 flex items-center justify-between border-b border-surface-container pb-4">
        <div className="flex items-center gap-2">
          <MaterialIcon name="rss_feed" className="text-[20px] text-primary" />
          <span className="text-sm font-semibold text-on-surface">
            Streaming de eventos en vivo
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 animate-ping rounded-full bg-primary"></span>
          <span className="text-xs text-on-surface-variant">En vivo</span>
        </div>
      </div>
      <div className="space-y-3">
        {checks.length === 0 ? (
          <p className="rounded-xl bg-surface-container-low p-4 text-center text-sm text-on-surface-variant">
            Aún no hay actividad reciente de los sitios públicos.
          </p>
        ) : (
          checks.map((c) => {
            const chip =
              c.status === "ok"
                ? "bg-primary-container/50 text-on-primary-container"
                : c.status === "warning"
                  ? "bg-tertiary-container/50 text-on-tertiary-container"
                  : "bg-error-container text-on-error-container";
            const label =
              c.status === "ok"
                ? "OK"
                : c.status === "warning"
                  ? "Lento"
                  : "Caído";
            const chipText = c.statusCode ? `${c.statusCode} ${label}` : label;
            return (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-xl bg-surface-container-low p-3 text-sm"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className={`rounded px-2 py-0.5 text-xs font-bold ${chip}`}>
                    {chipText}
                  </span>
                  <span className="truncate font-medium text-on-surface">{c.url}</span>
                </div>
                <div className="flex shrink-0 items-center gap-4 text-on-surface-variant">
                  <span>{formatMs(c.responseMs)}</span>
                  <span className="text-xs">{timeAgo(new Date(c.checkedAt))}</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}