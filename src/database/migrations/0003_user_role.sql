CREATE TABLE "user_role" (
	"user_role_id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"role_id" integer NOT NULL,
	"sports_id" integer,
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
ALTER TABLE "user_role" ADD CONSTRAINT "user_role_user_id_user_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("user_id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "user_role" ADD CONSTRAINT "user_role_role_id_role_role_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."role"("role_id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "user_role" ADD CONSTRAINT "user_role_sports_id_sports_sports_id_fk" FOREIGN KEY ("sports_id") REFERENCES "public"."sports"("sports_id") ON DELETE no action ON UPDATE no action;
