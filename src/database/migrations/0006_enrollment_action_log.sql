CREATE TABLE IF NOT EXISTS "enrollment_action_log" (
  "log_id" serial PRIMARY KEY NOT NULL,
  "enrollment_id" integer NOT NULL,
  "action_type" text NOT NULL,
  "reason" text NOT NULL,
  "previous_end_date" date,
  "new_end_date" date,
  "previous_is_active" integer,
  "new_is_active" integer,
  "performed_by" integer,
  "performed_on" timestamp with time zone DEFAULT now()
);

DO $$ BEGIN
  ALTER TABLE "enrollment_action_log"
    ADD CONSTRAINT "enrollment_action_log_enrollment_id_enrollment_enrollment_id_fk"
    FOREIGN KEY ("enrollment_id") REFERENCES "public"."enrollment"("enrollment_id")
    ON DELETE no action ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
