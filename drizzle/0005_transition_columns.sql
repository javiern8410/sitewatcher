ALTER TABLE "sites" ADD COLUMN IF NOT EXISTS "last_response_ms" integer;
--> statement-breakpoint
ALTER TABLE "checks" ADD COLUMN IF NOT EXISTS "interval_minutes" integer;
--> statement-breakpoint
UPDATE "checks" AS c
SET "interval_minutes" = s."interval_minutes"
FROM "sites" AS s
WHERE c."site_id" = s."id"
  AND c."interval_minutes" IS NULL;
--> statement-breakpoint
UPDATE "sites" AS s
SET "last_response_ms" = (
  SELECT c."response_ms"
  FROM "checks" AS c
  WHERE c."site_id" = s."id"
  ORDER BY c."checked_at" DESC
  LIMIT 1
)
WHERE s."last_response_ms" IS NULL
  AND EXISTS (
    SELECT 1 FROM "checks" AS c WHERE c."site_id" = s."id"
  );
