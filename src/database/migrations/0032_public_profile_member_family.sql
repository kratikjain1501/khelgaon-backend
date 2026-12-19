CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE "user"
  ADD COLUMN IF NOT EXISTS "public_profile_id" text;

UPDATE "user"
SET "public_profile_id" = replace(
  encode(gen_random_bytes(18), 'base64'),
  '/',
  '_'
)
WHERE "public_profile_id" IS NULL OR trim("public_profile_id") = '';

ALTER TABLE "user"
  ALTER COLUMN "public_profile_id" SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "user_public_profile_id_unique"
  ON "user" ("public_profile_id");

CREATE TABLE IF NOT EXISTS "member_family_link" (
  "link_id" serial PRIMARY KEY NOT NULL,
  "member_user_id" integer NOT NULL REFERENCES "user"("user_id"),
  "family_user_id" integer NOT NULL REFERENCES "user"("user_id"),
  "relationship_label" text,
  "is_active" integer DEFAULT 1 NOT NULL,
  "is_deleted" integer DEFAULT 0 NOT NULL,
  "created_by" integer,
  "created_on" timestamp with time zone,
  "modified_by" integer,
  "modified_on" timestamp with time zone,
  "deleted_by" integer,
  "deleted_on" timestamp with time zone
);

CREATE UNIQUE INDEX IF NOT EXISTS "member_family_link_unique_active"
  ON "member_family_link" ("member_user_id", "family_user_id");