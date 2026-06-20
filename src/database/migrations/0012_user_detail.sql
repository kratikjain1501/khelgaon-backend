CREATE TABLE IF NOT EXISTS "user_detail" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL,
  "name" text NOT NULL,
  "father_name" text NOT NULL,
  "correspondence_address" text,
  "permanent_address" text,
  "blood_group" text,
  "pincode" text,
  "date_of_birth" date,
  "emergency_number" text,
  "occupation" text,
  "created_on" timestamp with time zone,
  "modified_on" timestamp with time zone
);

DO $$ BEGIN
  ALTER TABLE "user_detail"
    ADD CONSTRAINT "user_detail_user_id_user_user_id_fk"
    FOREIGN KEY ("user_id") REFERENCES "public"."user"("user_id")
    ON DELETE no action ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "user_detail_user_id_unique"
  ON "user_detail" ("user_id");

INSERT INTO "user_detail" (
  "user_id",
  "name",
  "father_name",
  "created_on",
  "modified_on"
)
SELECT
  u."user_id",
  u."name",
  u."father_name",
  COALESCE(u."created_on", NOW()),
  NOW()
FROM "user" AS u
WHERE u."is_deleted" = 0
  AND NOT EXISTS (
    SELECT 1 FROM "user_detail" AS ud WHERE ud."user_id" = u."user_id"
  );
