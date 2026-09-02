import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { SiteWithStats } from "@/domain/types";
import { formatUptime, formatMs } from "@/domain/utils";

interface SiteCardProps {
  site: SiteWithStats;
  href: string;
}

export function SiteCard({ site, href }: SiteCardProps) {
  return (
    <Link href={href} className="block">
      <Card className="transition-colors hover:border-primary/50">
        <CardHeader className="flex flex-row items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/5 text-lg font-bold text-primary">
              {site.name?.charAt(0).toUpperCase() ?? "S"}
            </div>
            <div>
              <CardTitle className="text-base">{site.name ?? site.url}</CardTitle>
              <p className="text-sm text-muted-foreground">{site.url}</p>
            </div>
          </div>
          <Badge variant={site.uptime >= 95 ? "default" : site.uptime >= 80 ? "secondary" : "destructive"}>
            {formatUptime(site.uptime)}
          </Badge>
        </CardHeader>
        <CardContent className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Respuesta: <span className="font-medium">{formatMs(site.avgResponseMs)}</span>
          </span>
          <span>
            Chequeos: <span className="font-medium">{site.totalChecks}</span>
          </span>
        </CardContent>
      </Card>
    </Link>
  );
}
