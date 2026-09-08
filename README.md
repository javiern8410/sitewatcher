# SiteWatcher

Dashboard de monitorización de sitios web (estilo Nagios moderno). Un usuario agrega la URL de su sitio y obtiene gráficos de disponibilidad online en las últimas 24 horas.

## Stack

- **Next.js 16** (App Router, LTS)
- **Neon Postgres** (via Vercel Marketplace) + **Drizzle ORM**
- **Clerk** (autenticación OAuth Google)
- **Tailwind CSS + shadcn/ui** (componentes UI)
- **Tremor** (gráficos del dashboard)
- **Vercel** (deploy, plan Hobby)

## Documentación

- [CHANGELOG.md](./CHANGELOG.md) — cambios aplicados y decisiones de diseño
- [ROADMAP.md](./ROADMAP.md) — pendientes por prioridad

## Características

- Agregar URL de un sitio y monitorear disponibilidad
- Dashboard con gráficos de status en las últimas 24h (uptime, tiempo de respuesta, distribución de estados)
- **Sin registrarse**: el dashboard queda **público** en `/public/{uuid}`, el registro caduca a las 24h
- **Registrado**: dashboard privado en `/dashboard/{uuid}`, historial persistente
- Planes: Free (3 sitios), Pro (15 sitios), Premium (ilimitado)

## Estructura (Clean Architecture)

```
src/
├── domain/           # Entidades y reglas de negocio (tipos, planes, utils)
├── application/      # Casos de uso (servicios de aplicación)
├── infrastructure/   # Adaptadores (db con Drizzle/Neon, servicios externos)
├── components/       # Componentes UI (shadcn, dashboard, landing)
└── app/              # Rutas Next.js (páginas, layouts, API routes)
```

## Configuración

### 1. Base de datos (Neon)

1. Crea un proyecto Neon desde [Vercel Marketplace](https://vercel.com/marketplace) o [Neon Console](https://neon.tech)
2. Copia la connection string pooled a `DATABASE_URL` en `.env.local`
3. Aplica las migraciones:

```bash
npx drizzle-kit generate   # genera migraciones SQL
npx drizzle-kit push       # aplica directamente (dev)
```

### 2. Autenticación (Clerk)

```bash
npx -y clerk@latest init
npx -y clerk@latest env pull   # escribe claves a .env.local
```

Activa **Google Provider** (SSO Connections) en la consola de Clerk. Para producción, usa credenciales OAuth propias.

### 3. Webhook de Clerk (sync de usuarios)

1. En la consola de Clerk → Webhooks, crea un endpoint a `https://tu-dominio/api/webhooks/clerk`
2. Escucha los eventos: `user.created`, `user.updated`, `user.deleted`
3. Copia el secret de firma (Svix) a `CLERK_WEBHOOK_SECRET` en `.env.local`

### 4. Monitoreo (Cron)

El monitoreo se dispara de forma externa mediante **cron-job.org** (gratuito), que hace un `GET` al endpoint `/api/cron/check`. La app **no** incluye un scheduler embebido; depende del trigger externo.

1. Guarda tu API key de cron-job.org (Console > Settings) en `CRONJOB_ORG_API_KEY` de tu `.env` (ya está en `.env.local`).
2. Crea (o úsalo ya creado en producción) un job en [cron-job.org](https://cron-job.org) vía REST API (`PUT https://api.cron-job.org/jobs` con header `Authorization: Bearer <CRONJOB_ORG_API_KEY>`):
   - **URL**: `https://sitewatcher-delta.vercel.app/api/cron/check`
   - **Método**: GET
   - **Header**: `Authorization: Bearer <CRON_SECRET>` (el valor de tu `.env`)
   - **Frecuencia**: cada 5 minutos (`schedule.minutes = [0,5,10,...,55]`)
   - Job de producción ya creado: **jobId `8378210`**
3. Job opcional de **insights** (SSL + vista previa + auditorías Lighthouse en lote) en `/api/cron/audit`, cada 6h (`hours=[3,9,15,21]`, jobId `8378526`).
4. El endpoint `/api/cron/check` rechaza peticiones sin el header `Authorization: Bearer <CRON_SECRET>` correcto.

> Nota: `vercel.json` ya no declara crons de Vercel (el plan Hobby solo permite crons diarios). El monitoreo se realiza exclusivamente vía cron-job.org.

## Scripts

```bash
npm run dev          # dev server
npm run build        # build de producción
npm run start        # servidor de producción
npm run lint         # lint
npx drizzle-kit generate   # genera migraciones
npx drizzle-kit push       # aplica migrations (dev)
npx drizzle-kit migrate    # aplica migrations (prod)
npx drizzle-kit studio     # UI para ver la DB
```

## Despliegue en Vercel

1. Instala la integración **Neon** desde Vercel Marketplace (inyecta `DATABASE_URL` automáticamente)
2. Conecta el repo y despliega
3. Configura las variables de entorno (ver `.env.local.example`)
4. Configura el webhook de Clerk apuntando a tu dominio de producción
5. Configura cron-job.org para el monitoreo

## Planes

| | Free (sin auth) | Free | Pro | Premium |
|---|---|---|---|---|
| Sitios | 1 | 3 | 15 | Ilimitado |
| Intervalo | 5 min | 5 min | 5 min | 1 min |
| Historial | 24h | 7 días | 30 días | 90 días |
| Dashboard privado | ❌ | ✅ | ✅ | ✅ |
| SSL check | ❌ | ✅ | ✅ | ✅ |
| Vista previa (OpenGraph) | ❌ | ❌ | ✅ | ✅ |
| Lighthouse (Core Web Vitals) | ❌ | ✅ | ✅ | ✅ |
| Alertas email | ❌ | ❌ | ✅ | ✅ |
| Alertas webhook | ❌ | ❌ | ❌ | ✅ |

> **Aviso a usuarios**: Sin registrarte, tu dashboard y enlace quedan **públicos** en `/public/{uuid}`. El registro publicado caduca a las 24 horas. Regístrate para tener un dashboard privado y persistente.

## Características (Insights)

Además del uptime, cada sitio incluye un panel **Insights** con:

- **Lighthouse / Core Web Vitals** (vía [PageSpeed Insights API](https://developers.google.com/speed/docs/insights/v5/get-started)): LCP, CLS, INP, TBT + scores de Performance, Accesibilidad, Prácticas y SEO. Botón **Run Audit** a demanda y auditoría automática en lote desde el cron (hasta 3 sitios sin audit en 24h por ejecución, cada 6h).
- **SSL Certificate**: verificación nativa TLS del dominio (emisor, validez, días para expirar, barra de riesgo). Botón **Check SSL**.
- **Vista previa (OpenGraph)**: miniatura del sitio vía su imagen `og:image`, junto con título, descripción y favicon extraídos del HTML. Botón **Actualizar** a demanda (planes Pro/Premium).
- Estas métricas se guardan por sitio y se actualizan automáticamente con el cron `/api/cron/audit` (SSL y vistas previas para todos los sitios; auditorías Lighthouse en lote limitado).

> Configura `PAGESPEED_API_KEY` (opcional) en el deploy para subir la cuota de auditorías. Sin key se usa la cuota gratuita de la API.
