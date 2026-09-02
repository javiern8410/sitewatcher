"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AreaChart, BarChart } from "@tremor/react";
import type { Check } from "@/domain/types";

interface StatusChartProps {
  checks: Check[];
}

export function StatusChart({ checks }: StatusChartProps) {
  const chartData = [...checks]
    .reverse()
    .map((check) => ({
      date: new Date(check.checkedAt).toISOString(),
      ResponseMs: check.responseMs ?? 0,
    }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tiempo de respuesta (ms)</CardTitle>
      </CardHeader>
      <CardContent>
        {chartData.length === 0 ? (
          <p className="py-12 text-center text-muted-foreground">
            Aún no hay datos de monitoreo
          </p>
        ) : (
          <AreaChart
            className="mt-4 h-72"
            data={chartData}
            index="date"
            categories={["ResponseMs"]}
            colors={["emerald"]}
            yAxisWidth={45}
            showAnimation
          />
        )}
      </CardContent>
    </Card>
  );
}

export function StatusTimeline({ checks }: StatusChartProps) {
  const timelineData = {
    ok: checks.filter((c) => c.status === "ok").length,
    warning: checks.filter((c) => c.status === "warning").length,
    critical: checks.filter((c) => c.status === "critical").length,
  };

  const barData = [
    { nombre: "Online", Cantidad: timelineData.ok },
    { nombre: "Advertencia", Cantidad: timelineData.warning },
    { nombre: "Caído", Cantidad: timelineData.critical },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Distribución de estados (24h)</CardTitle>
      </CardHeader>
      <CardContent>
        <BarChart
          className="mt-4 h-56"
          data={barData}
          index="nombre"
          categories={["Cantidad"]}
          colors={["emerald"]}
          yAxisWidth={30}
          showAnimation
        />
      </CardContent>
    </Card>
  );
}
