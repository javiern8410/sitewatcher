CREATE TABLE "audits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"site_id" uuid NOT NULL,
	"run_at" timestamp with time zone DEFAULT now() NOT NULL,
	"performance" integer,
	"accessibility" integer,
	"best_practices" integer,
	"seo" integer,
	"lcp_ms" integer,
	"cls" integer,
	"inp_ms" integer,
	"fcp_ms" integer,
	"tbt_ms" integer,
	"mobile" boolean DEFAULT true NOT NULL,
	"error" text
);
--> statement-breakpoint
CREATE TABLE "ssl_certs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"site_id" uuid NOT NULL,
	"check_at" timestamp with time zone DEFAULT now() NOT NULL,
	"valid" boolean DEFAULT false NOT NULL,
	"issuer" text,
	"valid_from" timestamp with time zone,
	"valid_to" timestamp with time zone,
	"days_left" integer,
	"error" text
);
--> statement-breakpoint
ALTER TABLE "audits" ADD CONSTRAINT "audits_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ssl_certs" ADD CONSTRAINT "ssl_certs_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_audits_site_id" ON "audits" USING btree ("site_id");--> statement-breakpoint
CREATE INDEX "idx_audits_run_at" ON "audits" USING btree ("run_at");--> statement-breakpoint
CREATE INDEX "idx_ssl_certs_site_id" ON "ssl_certs" USING btree ("site_id");--> statement-breakpoint
CREATE INDEX "idx_ssl_certs_check_at" ON "ssl_certs" USING btree ("check_at");