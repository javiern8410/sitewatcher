import Link from "next/link";
import { Navbar } from "@/components/landing/navbar";
import { AddSiteForm } from "@/components/landing/add-site-form";
import { getPublicSites } from "@/application/site-service";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const publicSites = await getPublicSites();

  return (
    <>
      <Navbar />
      <main className="flex-1">
        <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <h1 className="text-4xl font-bold tracking-tight text-[#1A1C1E] sm:text-6xl">
              Monitorea la disponibilidad de tu sitio web
            </h1>
            <p className="mt-6 text-lg leading-8 text-muted-foreground">
              Agrega la URL de tu sitio y obtén un dashboard con gráficos de status de
              disponibilidad en las últimas 24 horas, estilo Nagios pero más moderno.
            </p>
          </div>

          <div className="mx-auto mt-10 max-w-md space-y-4">
            <Card className="p-6">
              <CardContent className="space-y-4 p-0">
                <AddSiteForm isAuthenticated={false} />
              </CardContent>
            </Card>
            <p className="text-center text-xs text-muted-foreground">
              Sin registrarte, tu dashboard será <span className="font-medium">público</span>{" "}
              en la URL <code className="rounded bg-muted px-1">/public/&#123;uuid&#125;</code>.
              El registro caducará a las 24 horas.{" "}
              <Link href="/sign-up" className="text-primary underline">
                Regístrate
              </Link>{" "}
              para tener un dashboard privado.
            </p>
          </div>
        </section>

        <section className="border-t bg-neutral-50 py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl font-bold text-[#1A1C1E]">
              Sitios monitoreados en la comunidad
            </h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {publicSites.map((site) => (
                <Link key={site.id} href={`/public/${site.id}`}>
                  <Card className="transition-colors hover:border-primary/50">
                    <CardContent className="flex items-center justify-between p-4">
                      <div className="min-w-0">
                        <p className="font-medium text-[#1A1C1E]">{site.name ?? site.url}</p>
                        <p className="truncate text-sm text-muted-foreground">{site.url}</p>
                      </div>
                      <Badge
                        variant={
                          site.uptime >= 95
                            ? "default"
                            : site.uptime >= 80
                              ? "secondary"
                              : "destructive"
                        }
                      >
                        {site.uptime.toFixed(1)}%
                      </Badge>
                    </CardContent>
                  </Card>
                </Link>
              ))}
              {publicSites.length === 0 && (
                <p className="col-span-full text-center text-muted-foreground">
                  Aún no hay sitios monitoreados. ¡Sé el primero!
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-[#1A1C1E]">Planes</h2>
          <p className="mt-2 text-muted-foreground">
            Empieza gratis, escala cuando lo necesites.
          </p>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`rounded-2xl border p-6 ${
                  plan.highlighted ? "border-primary shadow-lg" : ""
                }`}
              >
                <h3 className="font-semibold text-[#1A1C1E]">{plan.name}</h3>
                <p className="mt-2 text-3xl font-bold text-[#1A1C1E]">
                  €{plan.price}
                  <span className="text-base font-normal text-muted-foreground">
                    /mes
                  </span>
                </p>
                <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2">
                      <span className="text-primary">✓</span> {feature}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </main>
    </>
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
