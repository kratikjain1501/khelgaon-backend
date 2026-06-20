CREATE TABLE "otp_session" (
	"otp_session_id" serial PRIMARY KEY NOT NULL,
	"mobile_no" text NOT NULL,
	"purpose" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"verified_at" timestamp with time zone,
	"consumed_at" timestamp with time zone,
	"attempt_count" integer DEFAULT 0 NOT NULL,
	"created_on" timestamp with time zone
);
