CREATE TABLE IF NOT EXISTS "family_member" (
  "family_member_id" serial PRIMARY KEY NOT NULL,
  "member_user_id" integer NOT NULL,
  "aadhar_no" text NOT NULL,
  "mobile_no" text NOT NULL,
  "name" text NOT NULL,
  "father_name" text,
  "relationship_label" text,
  "address" text NOT NULL,
  "pincode" text,
  "blood_group" text,
  "date_of_birth" date,
  "emergency_number" text,
  "photo_url" text,
  "enrolled_user_id" integer,
  "is_active" integer DEFAULT 1 NOT NULL,
  "is_deleted" integer DEFAULT 0 NOT NULL,
  "deleted_by" integer,
  "deleted_on" timestamp,
  "created_by" integer,
  "created_on" timestamp,
  "modified_by" integer,
  "modified_on" timestamp
);

ALTER TABLE "family_member"
  ADD CONSTRAINT "family_member_member_user_id_user_user_id_fk"
  FOREIGN KEY ("member_user_id") REFERENCES "public"."user"("user_id") ON DELETE no action ON UPDATE no action;

ALTER TABLE "family_member"
  ADD CONSTRAINT "family_member_enrolled_user_id_user_user_id_fk"
  FOREIGN KEY ("enrolled_user_id") REFERENCES "public"."user"("user_id") ON DELETE no action ON UPDATE no action;

CREATE UNIQUE INDEX IF NOT EXISTS "family_member_member_aadhar_active"
  ON "family_member" ("member_user_id", "aadhar_no");

INSERT INTO "family_member" (
  "member_user_id",
  "aadhar_no",
  "mobile_no",
  "name",
  "father_name",
  "relationship_label",
  "address",
  "pincode",
  "blood_group",
  "date_of_birth",
  "emergency_number",
  "photo_url",
  "enrolled_user_id",
  "is_active",
  "is_deleted",
  "created_by",
  "created_on",
  "modified_on"
)
SELECT
  l."member_user_id",
  u."aadhar_no",
  u."mobile_no",
  u."name",
  NULLIF(u."father_name", '—'),
  l."relationship_label",
  COALESCE(NULLIF(trim(ud."correspondence_address"), ''), NULLIF(trim(ud."permanent_address"), ''), '—'),
  ud."pincode",
  ud."blood_group",
  ud."date_of_birth",
  ud."emergency_number",
  ud."photo_url",
  u."user_id",
  l."is_active",
  l."is_deleted",
  l."created_by",
  l."created_on",
  l."modified_on"
FROM "member_family_link" l
INNER JOIN "user" u ON u."user_id" = l."family_user_id"
LEFT JOIN "user_detail" ud ON ud."user_id" = u."user_id"
WHERE NOT EXISTS (
  SELECT 1
  FROM "family_member" fm
  WHERE fm."member_user_id" = l."member_user_id"
    AND fm."aadhar_no" = u."aadhar_no"
);