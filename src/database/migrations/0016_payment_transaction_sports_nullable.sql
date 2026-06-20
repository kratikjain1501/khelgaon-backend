-- Allow booking payments without a sports (enrollment) FK reference.
ALTER TABLE "payment_transaction" ALTER COLUMN "sports_id" DROP NOT NULL;
