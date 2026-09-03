export async function register() {
  if (process.env.NEXT_RUNTIME && process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  const { startMonitoringInterval } = await import(
    "@/infrastructure/monitor-scheduler"
  );

  startMonitoringInterval();
}
