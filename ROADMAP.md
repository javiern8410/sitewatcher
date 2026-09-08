# Roadmap

Análisis de brechas: funcionalidades declaradas (README / planes) que aún no tienen lógica real.

## Plan reciente (dashboard) — ✅ completado
Planes (pago simulado `/dashboard/plans`), ajustes globales (`/dashboard/settings` + `user_settings`), notificaciones (`/dashboard/notifications` + tabla `notifications`), búsqueda de monitores (`?q=`), modal "Ver todos los logs", botones sin implementar removidos, borrado de cuenta con revocación de sesión + auto-reparación.

## Pendientes por prioridad

1. **Alertas por email (Pro/Premium)** — `user_settings.email_alerts` se guarda pero no hay proveedor de correo (Resend/nodemailer/SMTP). Pendiente: integrar un proveedor y enviar al cambiar de estado solo si el plan lo permite y `email_alerts=true`.
2. **Alertas por webhook (Premium)** — ✅ completado — `notifyStateChange` en `alert-service.ts` hace POST al `webhook_url` (timeout 5 s) con payload de la transición solo si el plan lo permite (`hasWebhookAlerts`) y hay URL configurada.
3. **Notificaciones in-app tipo `alert`** — ✅ completado — `notifyStateChange` crea notificación `kind:alert` con título `<site> caído/lento/recuperado`, body con detalle del check y enlace a `/dashboard/{id}`. `monitor-service` la invoca tras cada check comparando el check previo con el actual.
4. **Enforce de límites por plan**:
   - `checkIntervalMinutes` — `api/sites/[uuid]` permite 1–60 min a cualquier plan. → limitar el mínimo según el plan (Free/Pro 5, Premium 1).
   - `historyDays` — `api/checks/[uuid]` permite hasta 90 días y `getDashboardData` usa 30 fijo. → respetar `historyDays` del plan.
5. **Status page pública (Pro/Premium)** — flag `hasStatusPage` sin uso; los sitios registrados son siempre privados (`isPublic: !userId`). Pendiente: toggle para publicar el sitio y página pública propia.
6. **Aplicar ajustes guardados**:
   - `theme` — aplicar con next-themes/ThemeProvider.
   - `locale` / `timezone` — fechas hardcodeadas a `es-ES`; usar la zona horaria del usuario.
   - `defaultHistoryDays` — `uptime-history-panel` usa rangos fijos; consumir el valor guardado.
7. **Flags de plan sin uso** — `hasMultiRegion` (probe single-region) y `hasDetailedResponseTime` declarados sin implementar.