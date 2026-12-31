ALTER TABLE "enquiries" ADD COLUMN "owner_id" text;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "referral" text;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "owner_id" text;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "referral_code" text;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "referred_by" uuid;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "referral_rewarded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_owner_id_app_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "providers" ADD CONSTRAINT "providers_owner_id_app_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "providers" ADD CONSTRAINT "providers_referred_by_providers_id_fk" FOREIGN KEY ("referred_by") REFERENCES "public"."providers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "providers" ADD CONSTRAINT "providers_referral_code_unique" UNIQUE("referral_code");