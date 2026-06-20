ALTER TABLE "enrollment" ADD COLUMN "student_name" text;--> statement-breakpoint
UPDATE "enrollment" AS e
SET "student_name" = u."name"
FROM "user" AS u
WHERE e."user_id" = u."user_id"
  AND e."student_name" IS NULL;--> statement-breakpoint
ALTER TABLE "enrollment" ALTER COLUMN "student_name" SET NOT NULL;
