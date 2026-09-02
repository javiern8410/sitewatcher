import { auth } from "@clerk/nextjs/server";
import { AddSiteForm } from "@/components/landing/add-site-form";
import { SiteCard } from "@/components/dashboard/site-card";
import { getSitesByUserId } from "@/application/site-service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { userId } = await auth();
  if (!userId) return null;

  const sites = await getSitesByUserId(userId);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-[#1A1C1E]">
          Mi dashboard
        </h1>
        <p className="mt-2 text-muted-foreground">
          Gestiona y monitorea tus sitios web en tiempo real.
        </p>
      </div>

      <Card className="max-w-md">
        <CardHeader>
          <CardTitle className="text-lg">Agregar nuevo sitio</CardTitle>
        </CardHeader>
        <CardContent>
          <AddSiteForm isAuthenticated={true} />
        </CardContent>
      </Card>

      <div>
        <h2 className="mb-4 text-xl font-semibold text-[#1A1C1E]">
          Tus sitios monitoreados ({sites.length})
        </h2>
        {sites.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              Aún no tienes sitios monitoreados. Agrega el primero arriba.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sites.map((site) => (
              <SiteCard key={site.id} site={site} href={`/dashboard/${site.id}`} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
