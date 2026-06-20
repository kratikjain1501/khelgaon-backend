CREATE TABLE "role" (
	"role_id" serial PRIMARY KEY NOT NULL,
	"role_name" text NOT NULL,
	"is_active" integer DEFAULT 1 NOT NULL,
	"is_deleted" integer DEFAULT 0 NOT NULL,
	"deleted_by" integer,
	"deleted_on" timestamp with time zone,
	"created_by" integer,
	"created_on" timestamp with time zone,
	"modified_by" integer,
	"modified_on" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "sports" (
	"sports_id" serial PRIMARY KEY NOT NULL,
	"sports_name" text NOT NULL,
	"capacity" integer NOT NULL,
	"is_active" integer DEFAULT 1 NOT NULL,
	"is_deleted" integer DEFAULT 0 NOT NULL,
	"deleted_by" integer,
	"deleted_on" timestamp with time zone,
	"created_by" integer,
	"created_on" timestamp with time zone,
	"modified_by" integer,
	"modified_on" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "sports_sub_category" (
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
--> statement-breakpoint
CREATE TABLE "slot" (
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
--> statement-breakpoint
CREATE TABLE "fee_period" (
	"period_id" serial PRIMARY KEY NOT NULL,
	"period_name" text NOT NULL,
	"months" integer NOT NULL,
	"is_active" integer DEFAULT 1 NOT NULL,
	"is_deleted" integer DEFAULT 0 NOT NULL,
	"deleted_by" integer,
	"deleted_on" timestamp with time zone,
	"created_by" integer,
	"created_on" timestamp with time zone,
	"modified_by" integer,
	"modified_on" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "fees" (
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
--> statement-breakpoint
CREATE TABLE "user" (
	"user_id" serial PRIMARY KEY NOT NULL,
	"aadhar_no" text NOT NULL,
	"mobile_no" text NOT NULL,
	"name" text NOT NULL,
	"father_name" text NOT NULL,
	"fee_concession" integer NOT NULL,
	"is_active" integer DEFAULT 1 NOT NULL,
	"is_deleted" integer DEFAULT 0 NOT NULL,
	"deleted_by" integer,
	"deleted_on" timestamp with time zone,
	"created_by" integer,
	"created_on" timestamp with time zone,
	"modified_by" integer,
	"modified_on" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "payment_transaction" (
	"transaction_id" serial PRIMARY KEY NOT NULL,
	"trans_date" timestamp with time zone NOT NULL,
	"user_id" integer NOT NULL,
	"status" text NOT NULL,
	"response" text NOT NULL,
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
--> statement-breakpoint
CREATE TABLE "enrollment" (
	"enrollment_id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"mobile_no" text NOT NULL,
	"form_value" text NOT NULL,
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
--> statement-breakpoint
ALTER TABLE "sports_sub_category" ADD CONSTRAINT "sports_sub_category_sports_id_sports_sports_id_fk" FOREIGN KEY ("sports_id") REFERENCES "public"."sports"("sports_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "slot" ADD CONSTRAINT "slot_sports_id_sports_sports_id_fk" FOREIGN KEY ("sports_id") REFERENCES "public"."sports"("sports_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "slot" ADD CONSTRAINT "slot_category_id_sports_sub_category_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."sports_sub_category"("category_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fees" ADD CONSTRAINT "fees_period_id_fee_period_period_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."fee_period"("period_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fees" ADD CONSTRAINT "fees_sports_id_sports_sports_id_fk" FOREIGN KEY ("sports_id") REFERENCES "public"."sports"("sports_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fees" ADD CONSTRAINT "fees_category_id_sports_sub_category_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."sports_sub_category"("category_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_transaction" ADD CONSTRAINT "payment_transaction_user_id_user_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_transaction" ADD CONSTRAINT "payment_transaction_sports_id_sports_sports_id_fk" FOREIGN KEY ("sports_id") REFERENCES "public"."sports"("sports_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrollment" ADD CONSTRAINT "enrollment_user_id_user_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("user_id") ON DELETE no action ON UPDATE no action;