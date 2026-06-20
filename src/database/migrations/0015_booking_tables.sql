CREATE TABLE IF NOT EXISTS "booking_sport" (
  "sports_id" serial PRIMARY KEY NOT NULL,
  "sports_name" text NOT NULL,
  "capacity" integer NOT NULL,
  "registration_fee" numeric(10, 2) DEFAULT '0.00' NOT NULL,
  "is_active" integer DEFAULT 1 NOT NULL,
  "is_deleted" integer DEFAULT 0 NOT NULL,
  "deleted_by" integer,
  "deleted_on" timestamp with time zone,
  "created_by" integer,
  "created_on" timestamp with time zone,
  "modified_by" integer,
  "modified_on" timestamp with time zone
);

CREATE TABLE IF NOT EXISTS "booking_sport_sub_category" (
  "category_id" serial PRIMARY KEY NOT NULL,
  "category_name" text NOT NULL,
  "sports_id" integer NOT NULL,
  "is_active" integer DEFAULT 1 NOT NULL,
  "is_deleted" integer DEFAULT 0 NOT NULL,
  "deleted_by" integer,
  "deleted_on" timestamp with time zone,
  "created_by" integer,
  "created_on" timestamp with time zone,
  "modified_by" integer,
  "modified_on" timestamp with time zone
);

CREATE TABLE IF NOT EXISTS "booking_slots" (
  "slot_id" serial PRIMARY KEY NOT NULL,
  "sports_id" integer NOT NULL,
  "description" text NOT NULL,
  "category_id" integer,
  "is_active" integer DEFAULT 1 NOT NULL,
  "is_deleted" integer DEFAULT 0 NOT NULL,
  "deleted_by" integer,
  "deleted_on" timestamp with time zone,
  "created_by" integer,
  "created_on" timestamp with time zone,
  "modified_by" integer,
  "modified_on" timestamp with time zone
);

CREATE TABLE IF NOT EXISTS "booking_fees" (
  "fee_id" serial PRIMARY KEY NOT NULL,
  "period_id" integer NOT NULL,
  "sports_id" integer NOT NULL,
  "category_id" integer,
  "amount" numeric(10, 2) NOT NULL,
  "is_active" integer DEFAULT 1 NOT NULL,
  "is_deleted" integer DEFAULT 0 NOT NULL,
  "deleted_by" integer,
  "deleted_on" timestamp with time zone,
  "created_by" integer,
  "created_on" timestamp with time zone,
  "modified_by" integer,
  "modified_on" timestamp with time zone
);

CREATE TABLE IF NOT EXISTS "bookings" (
  "booking_id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL,
  "mobile_no" text NOT NULL,
  "student_name" text NOT NULL,
  "slot_id" integer NOT NULL,
  "period_id" integer NOT NULL,
  "sports_id" integer NOT NULL,
  "category_id" integer,
  "transaction_id" integer,
  "transaction_status" text,
  "remarks" text,
  "registration_fee" numeric(10, 2),
  "enrollment_fee" numeric(10, 2),
  "total_fee" numeric(10, 2),
  "registration_date" date NOT NULL,
  "start_date" date NOT NULL,
  "end_date" date NOT NULL,
  "is_active" integer DEFAULT 1 NOT NULL,
  "is_deleted" integer DEFAULT 0 NOT NULL,
  "deleted_by" integer,
  "deleted_on" timestamp with time zone,
  "created_by" integer,
  "created_on" timestamp with time zone,
  "modified_by" integer,
  "modified_on" timestamp with time zone
);

ALTER TABLE "booking_sport_sub_category"
  ADD CONSTRAINT "booking_sport_sub_category_sports_id_booking_sport_sports_id_fk"
  FOREIGN KEY ("sports_id") REFERENCES "booking_sport"("sports_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "booking_slots"
  ADD CONSTRAINT "booking_slots_sports_id_booking_sport_sports_id_fk"
  FOREIGN KEY ("sports_id") REFERENCES "booking_sport"("sports_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "booking_slots"
  ADD CONSTRAINT "booking_slots_category_id_booking_sport_sub_category_category_id_fk"
  FOREIGN KEY ("category_id") REFERENCES "booking_sport_sub_category"("category_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "booking_fees"
  ADD CONSTRAINT "booking_fees_period_id_fee_period_period_id_fk"
  FOREIGN KEY ("period_id") REFERENCES "fee_period"("period_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "booking_fees"
  ADD CONSTRAINT "booking_fees_sports_id_booking_sport_sports_id_fk"
  FOREIGN KEY ("sports_id") REFERENCES "booking_sport"("sports_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "booking_fees"
  ADD CONSTRAINT "booking_fees_category_id_booking_sport_sub_category_category_id_fk"
  FOREIGN KEY ("category_id") REFERENCES "booking_sport_sub_category"("category_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_user_id_user_user_id_fk"
  FOREIGN KEY ("user_id") REFERENCES "user"("user_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_slot_id_booking_slots_slot_id_fk"
  FOREIGN KEY ("slot_id") REFERENCES "booking_slots"("slot_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_period_id_fee_period_period_id_fk"
  FOREIGN KEY ("period_id") REFERENCES "fee_period"("period_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_sports_id_booking_sport_sports_id_fk"
  FOREIGN KEY ("sports_id") REFERENCES "booking_sport"("sports_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_category_id_booking_sport_sub_category_category_id_fk"
  FOREIGN KEY ("category_id") REFERENCES "booking_sport_sub_category"("category_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_transaction_id_payment_transaction_transaction_id_fk"
  FOREIGN KEY ("transaction_id") REFERENCES "payment_transaction"("transaction_id") ON DELETE NO ACTION ON UPDATE NO ACTION;
