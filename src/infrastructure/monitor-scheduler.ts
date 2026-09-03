import { runChecks } from "@/application/monitor-service";
import { cleanupExpiredSites } from "@/application/site-service";

const INTERVAL_MS = 5 * 60 * 1000;
const FIRST_RUN_DELAY_MS = 15 * 1000;

let started = false;

export function startMonitoringInterval(): void {
  if (started) return;
  started = true;

  const trigger = async () => {
    try {
      await cleanupExpiredSites();
      await runChecks();
    } catch (err) {
      console.error(
        "[monitor] error running scheduled checks:",
        err instanceof Error ? err.message : err
      );
    }
  };

  setTimeout(trigger, FIRST_RUN_DELAY_MS);
  setInterval(trigger, INTERVAL_MS);
}
