export function logExternalError(
  service: string,
  detail: Record<string, unknown>,
  err?: unknown
): void {
  const entry: Record<string, unknown> = { ...detail };
  if (err !== undefined) {
    entry.error =
      err instanceof Error
        ? { message: err.message, stack: err.stack }
        : String(err);
  }
  console.error(`[external:${service}]`, JSON.stringify(entry));
}

export function logExternalWarning(
  service: string,
  detail: Record<string, unknown>
): void {
  console.warn(`[external:${service}]`, JSON.stringify(detail));
}