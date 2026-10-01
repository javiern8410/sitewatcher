# Registro de cambios y decisiones

Historial de cambios aplicados al proyecto y decisiones de diseño tomadas. Se actualiza a medida que avanza el trabajo. La lista de pendientes vive en [ROADMAP.md](./ROADMAP.md).

Formato: últimos cambios primero. Cada entrada agrupa los commits relacionados y la motivación.

---

## Migración reproducible de columnas de transición — ✅ aplicado

- `0005_transition_columns.sql` versiona `sites.last_response_ms` y `checks.interval_minutes`, que ya estaban en el schema Drizzle pero se habían aplicado en producción con `db:push`.
- Los `ADD COLUMN IF NOT EXISTS` permiten ejecutar la migración tanto en bases que ya tienen esas columnas como en bases creadas solo con migraciones. El backfill rellena únicamente valores nulos: cadencia desde `sites.interval_minutes` y latencia desde el check más reciente.
- Se añade snapshot y journal Drizzle encadenados a `0004_logical_deletion`.
- En la base existente, el ledger estaba vacío aunque el schema de `0000`–`0003` ya existía por `db:push`. Tras verificar tablas, columnas, índices y FKs, se registraron como baseline los hashes `0000`–`0003`; después `db:migrate` aplicó `0004` y `0005` con la conexión `DATABASE_URL_UNPOOLED`.
- Verificación posterior: seis migraciones en `drizzle.__drizzle_migrations`, columnas de transición/tombstone presentes y todas las FKs con `RESTRICT`.

**Decisión:** el historial de migraciones debe construir el schema actual desde cero y también reconciliar de forma no destructiva bases previamente actualizadas con `db:push`.

---

## Cron fail-closed cuando falta el secreto — ✅ aplicado

- Los endpoints `/api/cron/check` y `/api/cron/audit` comparten `authorizeCronRequest` y ya no omiten autenticación cuando `CRON_SECRET` está ausente.
- Variable ausente o vacía: `500` de configuración; bearer ausente o incorrecto: `401`; solo bearer exacto con secreto configurado llega a los trabajos.

**Decisión:** fallo cerrado ante configuración incompleta; ningún trabajo de cron se inicia si no hay secreto válido.

---

## Borrado lógico, retención transaccional y revocación segura — ✅ aplicado

- **Sitios**: eliminar desde el dashboard y expirar por TTL ahora establecen `sites.deleted_at`; no se borran filas. La expiración sigue procesándose en lote desde cron. Los sitios archivados dejan de aparecer ni ser procesables por listados, dashboards, API de UUID, checks, alertas, previews, SSL y auditorías. La FK de sites a users y las FKs de historiales/settings/notificaciones ahora usan `ON DELETE RESTRICT`, evitando cascadas destructivas.
- **Cuentas**: la baja usa una única sentencia SQL con CTE que marca la cuenta y todos sus sitios como archivados, y desactiva email/webhook; los registros relacionados se conservan. `clerk_ban_pending` persiste la revocación pendiente: Clerk `banUser` revoca sesiones y bloquea nuevos accesos; el cron reintenta si el proveedor falla. El webhook `user.deleted` archiva localmente sin volver a borrar datos, y eventos `user.created/updated` no reactivan una cuenta tombstoned.
- **Idempotencia**: los cambios de estado son `UPDATE ... WHERE deleted_at IS NULL`; la verificación de propiedad forma parte del `UPDATE` del sitio. La baja de cuenta es una sola sentencia atómica en Postgres (Neon HTTP no ofrece transacciones interactivas); la revocación externa queda en outbox/retry porque no puede participar en la transacción local.
- Migración versionada `0004_logical_deletion`: añade tombstones/estado de reintento, índices y restricciones `RESTRICT`.

**Decisión:** no ejecutar borrados físicos de datos de negocio desde la aplicación. Archivado bloquea acceso y procesamiento, pero conserva filas e historial; la revocación de identidad se realiza por ban de Clerk, nunca borrando el usuario allí.

---

## Intervalo inicial por tipo de usuario y expiración pública — ✅ aplicado

- `StartForm` deja de enviar un intervalo fijo de 15 minutos. `POST /api/sites` aplica el default en servidor: 15 minutos para visitantes y 5 minutos para usuarios autenticados; los formularios que envían un intervalo explícito mantienen su selección, sujeta a los límites del plan.
- Los sitios de visitante conservan su expiración a las 24 horas y la limpieza física de filas vencidas sigue ejecutándose desde el cron.
- Las consultas por UUID, el feed de sitios públicos y la telemetría pública excluyen registros vencidos. Las respuestas obtenidas de la caché vuelven a comprobar `expiresAt` antes de servirse, por lo que la visibilidad no depende de que el cron haya purgado ya la fila.

**Decisión:** la expiración es una regla de acceso, además de una tarea de limpieza. Se conserva la purga periódica, pero un retraso del cron no debe mantener visible un dashboard vencido.

---

## Modelo de transiciones: la BD solo guarda cambios de estado — ✅ aplicado

- **El job ya no inserta una fila por probe**: `runChecks` y `checkSiteById` comparan el estado del último registro (`latest.status`) con el resultado del probe y **solo insertan si cambió** (`ok`/`warning`/`critical` + datos del check). El sitio se actualiza en cada corrida con `last_checked_at` y el nuevo `last_response_ms` (latencia en vivo sin persistir filas intermedias). `notifyStateChange` sigue disparando solo ante transición real y con registro previo existente.
- **Cadencia por transición**: nueva columna `checks.interval_minutes` (cadencia del sitio en el momento del cambio) para reconstruir el tiempo transcurrido entre transiciones aunque luego se edite la frecuencia. Nuevo `sites.last_response_ms` para la latencia del último probe.
- **Lectura por expansión**: `site-service` expone helpers (`fetchExpansionSets`, `expandSiteProbes`, `computeSiteStats`) que reconstruyen los probes **por intervalo** a partir de un ancla (último registro anterior a la ventana) + transiciones, manteniendo cada estado hasta el siguiente cambio. Se reescriben sobre ellos `getSiteStats`, `getSitesByUserId`, `getPublicSites`, `getDashboardData`, `getChecksByWindow` (CSV y modal de logs) y `getRecentChecksByUser` (tendencia con serie completa en vez de 2000 filas crudas). `uptime`, "chequeos" y conteos por estado pasan a ser **computados**; `avgResponseMs` es la media de las transiciones de la ventana.
- **Compactación del histórico**: script one-off que borró las filas consecutivas con el mismo status por sitio (`lag()`) y backfilleó `interval_minutes` desde `sites.interval_minutes`. Resultado: **3419 → 285 filas** (misma información de estado, ~11× menos registros).
- Migración aplicada con `drizzle-kit push` (columnas `interval_minutes` y `last_response_ms`).

**Decisión:** el objetivo es bajar las operaciones/escrituras del free tier de Neon. Se compra almacenamiento de estados compacto (transiciones) a cambio de un cómputo barato en lectura (los huecos se reconstruyen por frecuencia); un sitio estable de 5 min pasa de 288 filas/día a 0–2. Trade-off: la latencia entre transiciones solo existe como `last_response_ms` del sitio (la media de la ventana usa las latencias de las transiciones).

---

## Comunidad en vivo: ISR + invalidación al crear sitios — ✅ aplicado

- **La sección de comunidad ya no arranca vacía**: la home pasa de `force-static` a **ISR** (`revalidate = 30 s`). Los datos públicos (sitios, métricas y telemetría) se **renderizan en el servidor y entran dentro del HTML** que sirve el CDN, de modo que al entrar el usuario ve la información de inmediato, sin los skeletons del fetch posterior a hidratación.
- **Al agregar un sitio se actualiza la sección**: `POST /api/sites` (visitante) invalida la caché TTL del feed (`invalidatePublicFeedCache`) y llama a `revalidatePath("/")`, regenerando la home con el nuevo sitio al momento en vez de esperar los 30 s de ISR. El feed `/api/public/feed` acorta su stale de 300 s a `s-maxage=30, stale-while-revalidate=60` y el TTL del servidor baja a 30 s.
- **Refresco en vivo en cliente**: `CommunityFeed` recibe ahora los datos iniciales por props y refresca en segundo plano cada 30 s (y al ganar foco) con un fetch sin caché de CDN (`?t=`), cubriendo el caso de alguien ya mirando la página cuando se crea un sitio en otra pestaña.
- `getPublicSites`/`getRecentPublicChecks` se ejecutan ahora también durante el prerender/ISR; por diseño de ISR la home se mantiene estática en el CDN (sin penalizar FCP) y su revalidación está gobernada por los 30 s.

**Decisión:** el dato de comunidad es "volátil" pero queríamos que la landing lo muestre al instante y que cree sitios sin esperas → mejor entre ambos mundos: HTML estático con datos (ISR) + invalidación dirigida en la creación + refresh ligero en cliente. Trade-off: una query agregada extra en cada regeneración ISR (limitada a 1/30 s por deploy).

---

## Sin duplicados en la comunidad y captcha en el formulario público — ✅ aplicado

- **Validación anti-duplicados en sitios públicos**: al crear un sitio como invitado (`POST /api/sites` sin sesión), `createSite` comprueba primero si ya existe un sitio **público activo** (misma URL normalizada y no expirado); si existe, lo **devuelve en lugar de insertar** uno nuevo (respuesta `200` con `duplicate: true`; si no, `201` con `duplicate: false`). Así un mismo sitio no aparece dos veces en la comunidad.
- **Dedupe defensivo en lectura**: `getPublicSites` (el feed de monitores de la comunidad) agrupa por URL y se queda con el sitio más reciente, de modo que también se limpian duplicados que ya existieran en BD antes de esta validación.
- **Captcha simple en `StartForm`** (formulario público de la landing): reto aritmético "¿Cuánto es A + B?" generado aleatoriamente, con entrada numérica y botón de refrescar nueva pregunta. Si la respuesta no coincide, no se envía el `POST` y se regenera el reto. Detección previa del duplicado: aviso con toast y redirección a la página pública del sitio ya existente.
- Nota: el captcha es client-side (anti-spam ligero, no rompe el prerender estático: se genera al enfocar el campo URL, sin `setState` en efectos). Para un antispam fuerte haría falta un provider (turnstile/recaptcha) en el servidor.

---

## PageSpeed: font-display y jerarquía de encabezados — ✅ aplicado

- **Visualización de fuentes**: el cargador async de Material Symbols usa ahora `display=swap` (antes `block`) en la URL de Google Fonts, tal y como recomienda la auditoría. Para que `swap` no muestre las ligaduras del icono como texto, se ocultan los iconos hasta que la fuente está lista (`visibility: hidden` en `.material-symbols-outlined` + clase `ms-ready` en `html` activada con `document.fonts.ready` y un timeout de 3,5 s de respaldo).
- **Jerarquía de encabezados**: el título "Estado global del clúster" del hero pasa de `<h3>` a `<h2>` (venía después del `<h1>` sin nivel intermedio), y el nombre del sitio en las tarjetas de la comunidad pasa de `<h4>` a `<h3>` (estaba tras el `<h2>` de sección). Con esto la secuencia h1→h2→h3 ya no salta niveles.
- Nota: la petición a `la-wf.taboola.com` (0 B, colgada en la ruta crítica) **no aparece en el código de la app**; es ajena al stack (probable extensión/navegador con el que se ejecutó el test) y no se puede eliminar desde el proyecto.

---

## Rendimiento: home estática y datos de comunidad en cliente — ✅ aplicado

- La landing `/` se sirve **estática** (`force-static`) desde el CDN. Antes era `force-dynamic` y en cada visita anónima ejecutaba `auth()` + `getPublicSites()` (con N+1) + `getRecentPublicChecks()` contra Neon; con la BD fría (auto-pause de Neon) el TTFB disparaba FCP/LCP a ~23 s en PageSpeed Insights.
- Las secciones de comunidad (métricas, telemetría en vivo y monitores públicos) pasan a un cliente `CommunityFeed` que trae los datos de `/api/public/feed` tras la hidratación, con skeletons de altura fija (sin CLS).
- Nuevo endpoint `GET /api/public/feed` (con `Cache-Control: public, s-maxage=60`). `getPublicSites` y `getRecentPublicChecks` se cachean en el servidor 60 s (`withTtlCache` en `site-service.ts`), de modo que el feed repetido no vuelve a golpear Neon.
- `LandingDashboardSummary` pasa a cliente: solo se monta si hay sesión (`useUser`) y trae los sitios por `GET /api/sites`; la métrica de alertas se deriva de `lastCheck` de cada sitio ("Alertas activas").
- El navbar deja de usar `<Show>` de Clerk, que en App Router es un **server component que llama a `auth()`** (y en Clerk v7 los antiguos `SignedIn`/`SignedOut` fueron eliminados). Las acciones de sesión se mueven a `NavActions` (cliente con `useAuth`), lo que permite prerenderizar `/` sin request.
- Material Symbols se carga **sin bloquear el render**: se inyecta tras la hidratación (`MaterialSymbolsLoader`, `display=block`) en lugar de un `<link>` render-blocking en `<head>`.

**Decisión:** en una landing los FCP/LCP los manda el TTFB si hay Server Components con BD de por medio. Para anónimos no hace falta estado del servidor: página estática y todo lo volátil se mueve al cliente con caché y TTL. Trade-off: los usuarios logueados ven ahora también la telemetría/la comunidad (antes solo la veían los anónimos), y las acciones del navbar aparecen tras la hidratación (parpadeo de sesión mínimo en la home estática).

---

## Dashboard: reducir carga de BD en el panel de logs — ✅ aplicado

- `getDashboardData` calcula ahora las estadísticas del panel (uptime, ok/warning/critical y promedio de respuesta) con **agregados SQL** (`GROUP BY status` con `count(id)`, `count(responseMs)` y `avg(responseMs)`) en vez de cargar todos los checks y procesarlos en JS.
- La lista de checks del dashboard se acota con `.limit(RECENT_CHECKS_LIMIT)` (nueva constante `RECENT_CHECKS_LIMIT = 1500`): el panel muestra contexto reciente del histórico sin arrastrar la ventana completa por plan (hasta 90 días en Premium) en cada render.
- La tabla "Diagnostic Logs" muestra los **10 logs más recientes** (antes 20); el histórico completo sigue disponible bajo demanda vía el modal "Ver todos los logs" (`GET /api/checks/[uuid]?hours=`) y el cambio de rango de `UptimeHistoryPanel`.

**Decisión:** el resumen del panel se resuelve en la BD (una sola query agregada); al cliente solo llegan los checks recientes (1500) para el uptime inicial y la tabla resumida. El histórico completo no se mueve al cliente por defecto.

---

## Fix: tokens de color `error`/`on-error` faltantes — ✅ aplicado

- **Causa raíz**: el tema Material definía `--error-container`/`--on-error-container` pero **no** `--error`/`--on-error`, por lo que clases como `bg-error`, `text-error`, `text-on-error`, `border-error` no generaban ningún estilo (Tailwind las descartaba en silencio). El botón de eliminar parecía "igual que antes" precisamente por esto.
- Se añaden `--color-error` y `--color-on-error` al `@theme` y los valores `--error`/`--on-error` para claro (`#ba1a1a`/`#ffffff`) y oscuro (`#ffb4ab`/`#690005`) en `globals.css`.
- Efecto colateral positivo: todos los usos de `error`/`on-error` de la app (badge del marcador de notificaciones, textos de error de paneles, estado caído, modal de confirmación, etc.) ahora se renderizan en rojo correctamente.
- El botón "Eliminar cuenta" se muestra en rojo sólido con icono de papelera para señalizar la acción destructiva.

---

## Settings: botón de eliminar cuenta en rojo sólido — ✅ aplicado

- El botón "Eliminar cuenta" de la zona de peligro pasa de estar perfilado (outline) a rojo sólido para señalizar mejor la acción destructiva, igualando el estilo del botón del modal de confirmación.

---

## Navbar: enlaces de sección utilizables desde cualquier página — ✅ aplicado

- Los enlaces del navbar (`Funciones`, `Comunidad`, `Precios` y `Empezar`) usaban anclas `#seccion`, que solo existen en la home; desde otras páginas (`/public/[uuid]`) no llevaban a ninguna parte.
- Ahora usan `Link href="/#seccion"`: desde la home hacen scroll suave a la sección y desde cualquier otra página navegan a la home y posicionan en la sección.
- Las secciones de la home ya tenían `scroll-mt-24`, que compensa la altura del header fijo.

---

## Gráfico Response Time Trends — ✅ aplicado

- Nuevo componente cliente `src/components/dashboard/response-trend-chart.tsx` que sustituye al sparkline SVG manual (`TrendChart`) y al selector inactivo del panel.
- Usa `AreaChart` de Tremor (Recharts) con gradiente, área interactiva, leyenda clicable y tooltip personalizado (muestra sitio, valor en ms y estado OK/Lento/Caído).
- Interactividad real:
  - selector de rango dinámico (24 h / 7 d / 30 d / 90 d) — solo se muestran rangos con datos basados en la antigüedad real de los checks;
  - selector de sitio o "Todos los sitios";
  - la leyenda se puede clicar para aislar un sitio (evento `category` de Tremor) y volver a clicar para restaurar;
  - los datos se agregan en buckets de ~240 puntos con el último check del período (funciona de 24 h a 90 d sin saturar el render).
- Barra de métricas: Último, Promedio, Mediana (p50), P95 e Incidencias (destacado en rojo si hay alguna).
- `nuevo` dashboard carga ahora 2000 checks (`getRecentChecksByUser`) en vez de 30, para que la tendencia tenga datos reales.
- La tendencia se ancla al check más reciente (no a `Date.now()`) para evitar impurezas en render y cortes en el borde derecho.

---

## Confirmación al eliminar cuenta — ✅ aplicado

**Commit:** `0fd7c85`

- El botón "Eliminar cuenta" abre un modal de confirmación.
- Para desactivar el botón destructivo hay que escribir el email del usuario (o `ELIMINAR` si no hay email) en el input; sin coincidencia exacta el botón queda deshabilitado.
- Prima la robustez sobre la comodidad: una acción irreversible requiere una doble confirmación explícita.

---

## Enforce de límites por plan (#4) — ✅ aplicado

**Commits:** `b81c7ad`, `05f7ad7`

- `checkIntervalMinutes` se clampa al mínimo del plan en `createSite` (Free/Pro 5, Premium 1, invitado 5). El PATCH `api/sites/[uuid]` devuelve 400 si el valor es menor al mínimo; el POST `api/sites` valida 1–60 y deja el clamp al servicio.
- Sliders del dashboard (`sites-manager`, `add-site-form`) reciben el mínimo del plan como prop y lo usan como `min` del range.
- `historyDays` del plan del dueño fija:
  - la ventana de `getDashboardData` (antes fija a 30 días);
  - el tope de horas en `api/checks/[uuid]` (clamp de `hours` al máximo del plan);
  - la ventana por defecto de `getAlertsByUser` y de la página `/dashboard/alerts` (antes 30 días);
  - las opciones de rango visibles en `UptimeHistoryPanel` (`maxHistoryDays`) y el rango del modal de logs (`ViewLogsButton`).
- Nuevos helpers de dominio: `minIntervalForPlan`, `historyDaysForPlan`; nuevo `getUserById` en user-service. `DashboardData` ahora expone `historyDays`.

**Decisión:** la validación de formato (número, 1–60) vive en las rutas; el mínimo por plan se aplica de forma central en el servicio/capa de dominio para que ninguna ruta pueda saltárselo.

---

## Alertas de cambio de estado — webhook (Premium) y notificaciones in-app (#2 #3) — ✅ aplicado

**Commits:** `82b727d`, `35284e2`

- Nuevo `src/application/alert-service.ts`:
  - `classifyTransition(previous, current)` detecta solo transiciones reales (`up`/`down`/`slow`): no alerta si el estado se mantiene entre checks consecutivos.
  - `notifyStateChange` crea siempre una notificación `kind:"alert"` (título `<site> caído/lento/recuperado`, body con detalle del check, enlace a `/dashboard/{id}`) y, solo si el plan tiene `hasWebhookAlerts` y hay `webhook_url` configurado, hace `POST` al webhook con timeout de 5 s.
  - El payload incluye `event`, `site`, `status`, `statusCode`, `responseMs`, `error`, `previousStatus` y `checkedAt`, con `User-Agent: SiteWatcherBot/1.0`.
- `monitor-service` invoca `notifyStateChange` tras cada check (en `runChecks` y `checkSiteById`), comparando el check previo con el actual.
- Fallo del webhook se loguea con `logExternalError`/`logExternalWarning` y **no** rompe el check.

**Decisión:** una sola función `notifyStateChange` cubre ambos canales (#2 y #3). La notificación in-app es universal; el webhook es exclusivo de Premium y solo dispara si hay URL configurada. Un webhook que falla (timeout/red) se ignora.

---

## Dashboard: planes, ajustes, notificaciones, búsqueda y logs (última tanda) — ✅ aplicado

**Commits:** `cb90115`, `7a21688`, `f278e99`

- Páginas nuevas: `/dashboard/plans` (cambio de plan simulado escribiendo `users.plan`), `/dashboard/settings` (timezone, locale, theme, email alerts, webhook URL, borrado de cuenta), `/dashboard/notifications` (campana con contador de no leídas) + APIs `/api/me/*`.
- Búsqueda de monitores server-side vía `?q=` en `/dashboard`.
- Modal "Ver todos los logs" en el panel de logs (`GET /api/checks/[uuid]?hours=2160`, export CSV incluido).
- Plan de pago **simulado**: no hay Stripe; "comprar" actualiza el valor `plan` del usuario en Neon.
- Fix de serialización: `getDashboardUser()` devuelve `DashboardUser` plano (id, name, firstName, email, imageUrl) en vez de la clase Clerk `User`; todos los client components usan este tipo.
- Borrado de cuenta: `deleteUserByClerkId` también elimina el usuario en Clerk (`client.users.deleteUser`) y el frontend revoca la sesión con `clerk.signOut()`. `getOrCreateUserSettings` recrea el usuario desde Clerk si faltara.

**Decisión:** nunca pasar la clase `User` de Clerk a componentes client; serializar siempre a objeto plano para evitar errores de runtime/Server Component.

---

## Landing: rediseño y contenido para usuarios logueados — ✅ aplicado

**Commits:** `eb44851`, `52c72ec`, `47e4208`

- Secciones de marketing (hero, métricas, telemetría, planes, CTA) visibles también para usuarios logueados.
- Relleno del resumen del dashboard como gancho de "comunidad".
- Búsqueda con scroll suave y logo enlazado a la home.
- Rediseño completo siguiendo el diseño Stitch.

---

## Monitoreo y cron — ✅ aplicado

**Commits:** `a2f268c`, `6f033cf`, `73627fa`, `a000b02`, `00f16d4`, `cd9155d`

- Se eliminó el scheduler embebido y Vercel crons: el plan Hobby solo permite crons diarios. El monitoreo corre vía **cron-job.org** haciendo `GET /api/cron/check` (protegido con `CRON_SECRET` bearer). Job de producción: `8378210` (5 min).
- Chequeo **on-demand**: al visitar `/dashboard/{uuid}` o `/public/{uuid}` se ejecuta `checkSiteById` solo para ese sitio si es su momento; el cron mantiene el batch en `runChecks`.
- Cron de insights `/api/cron/audit` (cada 6h, job `8378526`): SSL + preview + auditorías Lighthouse en lote (máx. 3 por ejecución).
- Logs con respuestas reales de servicios externos (probe, audit, preview, tls) mediante `logExternalError`/`logExternalWarning`.
- `.npmrc` con `legacy-peer-deps` para resolver el conflicto de `date-fns` entre `@base-ui/react` y `@tremor/react`.

**Decisión:** ningún check del batch debe colgar el cron; tiempo de espera de red siempre acotado (`AbortController`). Los fallos de servicios externos no rompen el flujo, solo se registran.

---

## Insights: Lighthouse, SSL y vista previa OpenGraph — ✅ aplicado

**Commits:** `88dd6bf`, `386fae4`, `17c8d71`, `2b59085`

- Auditoría **Lighthouse / Core Web Vitals** vía PageSpeed Insights API: LCP, CLS, INP, TBT + scores (Performance, Accesibilidad, Buenas prácticas, SEO). Botón "Run Audit" a demanda y lote desde el cron; mensajes de error amigables según causa (cuota, red, servidor).
- Verificación **SSL** nativa con TLS: emisor, validez, días para caducar y barra de riesgo; botón "Check SSL".
- **Vista previa OpenGraph**: miniatura `og:image` + título/descripción/favicon extraídos del HTML; tarjeta compacta estilo "Vercel deployments"; botón "Actualizar".
- `PAGESPEED_API_KEY` opcional para subir cuota.

---

## Historial de uptime — ✅ aplicado

**Commits:** `01c7a7f`, `be95e8e`, `0877f20`, `c94693b`

- Selector de rango 24h / 7 / 30 / 90 días con fetch por ventana y caché por rango en el cliente.
- Barras pilares con ventana mínima de 24 h, agregación adaptativa (hora/día) y ajuste al rango real de datos.
- Botones **Re-check** y **Export CSV** funcionales.

---

## Fundamentos del proyecto

**Commits:** `bb7e5c1`, `bcceaea`, `c06b94e`, `022f86c`, `cc9845c`

- Implementación inicial: dashboard de monitorización con Next.js 16 (App Router), Neon Postgres + Drizzle ORM, Clerk (OAuth Google), Tailwind + shadcn/ui y Tremor.
- Dashboard funcional con lista de sitios y CRUD.
- Los sitios de usuarios registrados son privados (`isPublic: !userId`); los de invitados públicos en `/public/{uuid}` con caducidad de 24 h.
- Formulario público: mínimo 5 min de chequeo, canales de notificación desactivadas y upsell a registro/planes.

---

## Migración de la base de datos

**Decisión:** al no existir tabla `__drizzle_migrations` en Neon, **no** usar `drizzle-kit migrate`; aplicar cambios con `drizzle-kit push` (cubre generate + apply en dev).

---

## Decisiones de arquitectura (resumen)

- **Clean Architecture**: `domain` (reglas de negocio), `application` (casos de uso), `infrastructure` (adaptadores: DB, logging), `components` y `app` (Next.js).
- **Pago simulado**: no hay pasarela real; el plan se guarda en `users.plan`. Los flags `hasEmailAlerts`, `hasWebhookAlerts`, `hasStatusPage`, etc. se evalúan desde `domain/plans.ts`.
- **Un solo servicio de alertas** (`notifyStateChange`) para webhook e in-app; la detección exige transición de estado (nada de alertas por cada check del mismo estado).
- **Monitoreo dirigido por cron externo** (cron-job.org) + on-demand al visitar el sitio; no hay scheduler embebido.
- **Robustez ante servicios externos**: timeouts cortos y fallos logueados, nunca propagados al chequeo.
- **Enforcement de límites centralizado**: helpers de dominio (`minIntervalForPlan`, `historyDaysForPlan`) y clamp en el servicio; las rutas solo validan formato (devuelven 400).
- **Serialización de usuario**: `getDashboardUser()` siempre devuelve un objeto plano; nunca la clase `User` de Clerk a componentes client.
- **Workflow**: rama `develop`, commits por feature con mensaje breve descriptivo, roadmap persistido en el repo. Lint/build no bloqueados por el warning preexistente de fuentes en `layout.tsx`.
- **Verificación**: además de `tsc`, `eslint` y `next build`, se ejecutan smoke tests ad-hoc contra Neon vía `npx tsx` (datos de prueba limpios tras cada corrida).