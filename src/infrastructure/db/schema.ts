import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  uuid,
  index,
} from "drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clerkId: text("clerk_id").notNull().unique(),
    email: text("email").notNull(),
    plan: text("plan").notNull().default("free"),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    clerkBanPending: boolean("clerk_ban_pending").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("idx_users_clerk_id").on(table.clerkId),
    index("idx_users_clerk_ban_pending").on(table.clerkBanPending),
  ]
);

export const userSettings = pgTable(
  "user_settings",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "restrict" }),
    timezone: text("timezone").notNull().default("UTC"),
    locale: text("locale").notNull().default("es"),
    theme: text("theme").notNull().default("light"),
    emailAlerts: boolean("email_alerts").notNull().default(true),
    defaultHistoryDays: integer("default_history_days").notNull().default(30),
    webhookUrl: text("webhook_url"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("idx_user_settings_user_id").on(table.userId)]
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "restrict" }),
    kind: text("kind").notNull().default("system"),
    title: text("title").notNull(),
    body: text("body"),
    link: text("link"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("idx_notifications_user_id").on(table.userId),
    index("idx_notifications_read_at").on(table.readAt),
  ]
);

export const sites = pgTable(
  "sites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "restrict" }),
    url: text("url").notNull(),
    name: text("name"),
    isPublic: boolean("is_public").default(true).notNull(),
    intervalMinutes: integer("interval_minutes").default(5).notNull(),
    lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
    lastResponseMs: integer("last_response_ms"),
    ogTitle: text("og_title"),
    ogDescription: text("og_description"),
    ogImage: text("og_image"),
    favicon: text("favicon"),
    previewUpdatedAt: timestamp("preview_updated_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("idx_sites_user_id").on(table.userId),
    index("idx_sites_expires_at").on(table.expiresAt),
    index("idx_sites_deleted_at").on(table.deletedAt),
  ]
);

export const checks = pgTable(
  "checks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    siteId: uuid("site_id")
      .notNull()
      .references(() => sites.id, { onDelete: "restrict" }),
    status: text("status").notNull(),
    statusCode: integer("status_code"),
    responseMs: integer("response_ms"),
    error: text("error"),
    intervalMinutes: integer("interval_minutes"),
    checkedAt: timestamp("checked_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("idx_checks_site_id").on(table.siteId),
    index("idx_checks_checked_at").on(table.checkedAt),
    index("idx_checks_site_checked").on(table.siteId, table.checkedAt),
  ]
);

export const audits = pgTable(
  "audits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    siteId: uuid("site_id")
      .notNull()
      .references(() => sites.id, { onDelete: "restrict" }),
    runAt: timestamp("run_at", { withTimezone: true }).defaultNow().notNull(),
    performance: integer("performance"),
    accessibility: integer("accessibility"),
    bestPractices: integer("best_practices"),
    seo: integer("seo"),
    lcpMs: integer("lcp_ms"),
    cls: integer("cls"),
    inpMs: integer("inp_ms"),
    fcpMs: integer("fcp_ms"),
    tbtMs: integer("tbt_ms"),
    mobile: boolean("mobile").default(true).notNull(),
    error: text("error"),
  },
  (table) => [
    index("idx_audits_site_id").on(table.siteId),
    index("idx_audits_run_at").on(table.runAt),
  ]
);

export const sslCerts = pgTable(
  "ssl_certs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    siteId: uuid("site_id")
      .notNull()
      .references(() => sites.id, { onDelete: "restrict" }),
    checkAt: timestamp("check_at", { withTimezone: true }).defaultNow().notNull(),
    valid: boolean("valid").notNull().default(false),
    issuer: text("issuer"),
    validFrom: timestamp("valid_from", { withTimezone: true }),
    validTo: timestamp("valid_to", { withTimezone: true }),
    daysLeft: integer("days_left"),
    error: text("error"),
  },
  (table) => [
    index("idx_ssl_certs_site_id").on(table.siteId),
    index("idx_ssl_certs_check_at").on(table.checkAt),
  ]
);
