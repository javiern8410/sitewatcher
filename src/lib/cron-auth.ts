export type CronAuthorizationResult =
  | { authorized: true }
  | { authorized: false; status: 401 | 500; error: string };

export function authorizeCronRequest(
  configuredSecret: string | undefined,
  authorizationHeader: string | null
): CronAuthorizationResult {
  const secret = configuredSecret?.trim();
  if (!secret) {
    return {
      authorized: false,
      status: 500,
      error: "Servicio de cron no configurado",
    };
  }

  if (authorizationHeader !== `Bearer ${secret}`) {
    return { authorized: false, status: 401, error: "No autorizado" };
  }

  return { authorized: true };
}