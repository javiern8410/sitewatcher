import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import type { Check } from "@/domain/types";
import { formatMs, timeAgo, getStatusBadgeVariant } from "@/domain/utils";

interface ChecksTableProps {
  checks: Check[];
}

const STATUS_LABEL: Record<string, string> = {
  ok: "Online",
  warning: "Advertencia",
  critical: "Caído",
};

export function ChecksTable({ checks }: ChecksTableProps) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Estado</TableHead>
            <TableHead>Código HTTP</TableHead>
            <TableHead>Tiempo</TableHead>
            <TableHead>Error</TableHead>
            <TableHead>Hora</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {checks.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                Sin chequeos registrados
              </TableCell>
            </TableRow>
          ) : (
            checks.slice(0, 20).map((check) => (
              <TableRow key={check.id}>
                <TableCell>
                  <Badge variant={getStatusBadgeVariant(check.status)}>
                    {STATUS_LABEL[check.status] ?? check.status}
                  </Badge>
                </TableCell>
                <TableCell>{check.statusCode ?? "—"}</TableCell>
                <TableCell>{formatMs(check.responseMs)}</TableCell>
                <TableCell className="max-w-[200px] truncate" title={check.error ?? undefined}>
                  {check.error ?? "—"}
                </TableCell>
                <TableCell>{timeAgo(new Date(check.checkedAt))}</TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
