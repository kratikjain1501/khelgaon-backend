ALTER TABLE "sports" ADD COLUMN IF NOT EXISTS "image_url" text;

CREATE TABLE IF NOT EXISTS "enrollment_payment_ledger" (
  "ledger_id" serial PRIMARY KEY NOT NULL,
  "enrollment_id" integer NOT NULL,
  "transaction_id" integer,
  "amount" numeric(10, 2) NOT NULL,
  "paid_at" timestamp with time zone NOT NULL,
  "coverage_start" date NOT NULL,
  "coverage_end" date NOT NULL,
  "is_active" integer DEFAULT 1 NOT NULL,
  "is_deleted" integer DEFAULT 0 NOT NULL,
  "created_by" integer,
  "modified_by" integer,
  "created_on" timestamp with time zone DEFAULT now() NOT NULL,
  "modified_on" timestamp with time zone
);

DO $$ BEGIN
  ALTER TABLE "enrollment_payment_ledger"
    ADD CONSTRAINT "enrollment_payment_ledger_enrollment_id_enrollment_enrollment_id_fk"
    FOREIGN KEY ("enrollment_id") REFERENCES "enrollment"("enrollment_id");
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "enrollment_payment_ledger"
    ADD CONSTRAINT "enrollment_payment_ledger_transaction_id_payment_transaction_transaction_id_fk"
    FOREIGN KEY ("transaction_id") REFERENCES "payment_transaction"("transaction_id");
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

INSERT INTO "enrollment_payment_ledger" (
  "enrollment_id",
  "transaction_id",
  "amount",
  "paid_at",
  "coverage_start",
  "coverage_end",
  "is_active",
  "is_deleted",
  "created_on"
)
SELECT
  e."enrollment_id",
  e."transaction_id",
  e."total_fee",
  COALESCE(pt."trans_date", e."created_on"),
  e."start_date",
  e."end_date",
  1,
  0,
  COALESCE(e."created_on", NOW())
FROM "enrollment" e
LEFT JOIN "payment_transaction" pt ON pt."transaction_id" = e."transaction_id"
WHERE e."is_deleted" = 0
  AND e."transaction_status" = 'Paid'
  AND NOT EXISTS (
    SELECT 1
    FROM "enrollment_payment_ledger" l
    WHERE l."enrollment_id" = e."enrollment_id"
      AND l."is_deleted" = 0
  );