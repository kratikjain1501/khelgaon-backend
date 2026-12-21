-- Achievements and gallery activities shown on the public website.
CREATE TABLE IF NOT EXISTS "site_content" (
  "content_id" serial PRIMARY KEY,
  "content_type" text NOT NULL,
  "title" text NOT NULL,
  "description" text NOT NULL,
  "image_url" text,
  "is_active" integer NOT NULL DEFAULT 1,
  "is_deleted" integer NOT NULL DEFAULT 0,
  "deleted_by" integer,
  "deleted_on" timestamp with time zone,
  "created_by" integer,
  "created_on" timestamp with time zone,
  "modified_by" integer,
  "modified_on" timestamp with time zone
);
