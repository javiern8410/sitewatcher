# Roadmap

Análisis de brechas: funcionalidades declaradas (README / planes) que aún no tienen lógica real.

## Plan reciente (dashboard) — ✅ completado
Planes (pago simulado `/dashboard/plans`), ajustes globales (`/dashboard/settings` + `user_settings`), notificaciones (`/dashboard/notifications` + tabla `notifications`), búsqueda de monitores (`?q=`), modal "Ver todos los logs", botones sin implementar removidos, borrado de cuenta con revocación de sesión + auto-reparación.

## Riesgos de seguridad y fiabilidad

Prioridad de ejecución antes de ampliar el uso público o activar pagos reales. Cada punto incluye el criterio para cerrarlo.

1. **P0 — Cron accesible si falta `CRON_SECRET`** — `/api/cron/check` y `/api/cron/audit` solo comparan el bearer token cuando la variable existe; una configuración incompleta deja los endpoints abiertos. Validar la variable al arrancar o responder `500` si falta, y rechazar cualquier petición sin el secreto correcto. **Cierre:** pruebas para secreto ausente, incorrecto y correcto en ambos endpoints; ausente e incorrecto nunca ejecutan el trabajo.
2. **P0 — SSRF en solicitudes salientes** — Las URLs registradas aceptan hosts privados y las solicitudes de probe/preview siguen redirecciones; TLS y webhooks también conectan con destinos configurables. Centralizar la política de egress, bloquear loopback, redes privadas y link-local tanto para la URL inicial como para cada redirect, y validar DNS/IP para mitigar DNS rebinding. **Cierre:** pruebas con IPv4/IPv6 privadas, nombres que resuelven a IP privada, redirects a redes internas y destinos públicos válidos.
3. **P1 — El plan puede elevarse desde la propia cuenta** — `PATCH /api/me/plan` permite elegir `pro` o `premium`; actualmente el plan de pago simulado está documentado. Mantenerlo explícitamente como modo de desarrollo y, antes de integrar pagos, cambiar la mutación para que solo provenga de una fuente de entitlement confiable (webhook/proveedor de pago), no de una petición del cliente. **Cierre:** en producción un usuario no puede autoasignarse ni conservar un plan pagado sin entitlement válido.
4. **P1 — Acciones costosas sin cuota uniforme** — Un visitante de un sitio público puede forzar checks; las APIs de auditoría y SSL tampoco aplican de forma uniforme los flags de plan. Aplicar límites de plan en servidor y rate limiting/cooldown a check, Lighthouse, SSL y preview; no confiar en controles de interfaz. **Cierre:** pruebas anónimas y autenticadas verifican permisos por plan, cuota y cooldown, incluyendo respuestas concurrentes.
5. **P1 — Respuestas HTTP externas sin límite de bytes** — El probe consume el body completo y la vista previa recorta el HTML después de descargarlo entero, por lo que el límite actual no protege memoria. Leer streams con máximo de bytes, cancelar al alcanzar el límite y conservar el timeout. **Cierre:** una respuesta grande se aborta al tope configurado sin almacenarse completa; los cuerpos pequeños siguen procesándose.
6. **P2 — Métricas históricas pueden usar una cadencia equivocada** — La expansión aplica un solo intervalo por ventana aunque `checks.interval_minutes` se guarda por transición; además, un cambio de intervalo sin transición de estado no queda registrado como evento histórico. Definir cómo se representa un cambio de cadencia (por ejemplo, historial separado de intervalos) y reconstruir cada segmento con la cadencia vigente. **Cierre:** pruebas cubren cambios de 5 a 1 minuto con y sin transición de estado y producen conteos/uptime esperados.
7. **P2 — Falta una suite de regresión automatizada** — No se encontraron pruebas automatizadas ni un script de test en el proyecto. Incorporar un runner siguiendo las dependencias y convenciones del repo y cubrir primero autorización de cron, validación de egress, enforcement de planes y expansión de histórico. **Cierre:** las pruebas corren en CI y los riesgos anteriores tienen cobertura de casos permitidos y rechazados.

## Pendientes por prioridad

1. **Alertas por email (Pro/Premium)** — `user_settings.email_alerts` se guarda pero no hay proveedor de correo (Resend/nodemailer/SMTP). Pendiente: integrar un proveedor y enviar al cambiar de estado solo si el plan lo permite y `email_alerts=true`.
2. **Alertas por webhook (Premium)** — ✅ completado — `notifyStateChange` en `alert-service.ts` hace POST al `webhook_url` (timeout 5 s) con payload de la transición solo si el plan lo permite (`hasWebhookAlerts`) y hay URL configurada.
3. **Notificaciones in-app tipo `alert`** — ✅ completado — `notifyStateChange` crea notificación `kind:alert` con título `<site> caído/lento/recuperado`, body con detalle del check y enlace a `/dashboard/{id}`. `monitor-service` la invoca tras cada check comparando el check previo con el actual.
4. **Enforce de límites por plan** — ✅ completado:
   - `checkIntervalMinutes` — `createSite` clampa al mínimo del plan; PATCH `/api/sites/[uuid]` valida y devuelve 400 si por debajo; POST `/api/sites` valida 1–60 y createSite clampa; sliders del dashboard (`sites-manager`, `add-site-form`) reciben el mínimo del plan y ajustan el `min` del range.
   - `historyDays` — `getDashboardData` usa `historyDays` del plan del dueño como ventana (antes 30 fijo); GET `/api/checks/[uuid]` clampa el parámetro `hours` al máximo del plan; `getAlertsByUser` y la página `/dashboard/alerts` usan la ventana del plan; `UptimeHistoryPanel` filtra las opciones de rango según `maxHistoryDays` y `ViewLogsButton` usa `maxHours`.
5. **Status page pública (Pro/Premium)** — flag `hasStatusPage` sin uso; los sitios registrados son siempre privados (`isPublic: !userId`). Pendiente: toggle para publicar el sitio y página pública propia.
6. **Aplicar ajustes guardados**:
   - `theme` — aplicar con next-themes/ThemeProvider.
   - `locale` / `timezone` — fechas hardcodeadas a `es-ES`; usar la zona horaria del usuario.
   - `defaultHistoryDays` — `uptime-history-panel` usa rangos fijos; consumir el valor guardado.
7. **Flags de plan sin uso** — `hasMultiRegion` (probe single-region) y `hasDetailedResponseTime` declarados sin implementar.