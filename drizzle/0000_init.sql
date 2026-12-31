DO $$ BEGIN
 CREATE TYPE "public"."enquiry_kind" AS ENUM('quotation', 'question', 'renewal', 'record', 'complaint', 'appeal', 'privacy');
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."enquiry_status" AS ENUM('new', 'in_progress', 'closed');
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."record_status" AS ENUM('active', 'suspended', 'withdrawn', 'expired');
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "accreditation_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reference" text NOT NULL,
	"provider_id" uuid NOT NULL,
	"title" text NOT NULL,
	"category" text NOT NULL,
	"delivery_mode" text,
	"cpd_hours" numeric(6, 2),
	"issued_on" date NOT NULL,
	"expires_on" date NOT NULL,
	"status" "record_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "accreditation_records_reference_unique" UNIQUE("reference")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "enquiries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"language" text NOT NULL,
	"kind" "enquiry_kind" NOT NULL,
	"status" "enquiry_status" DEFAULT 'new' NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"organisation" text,
	"country" text,
	"services" text[] DEFAULT '{}' NOT NULL,
	"activity_count" integer,
	"message" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "providers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"name_ar" text,
	"country" text NOT NULL,
	"website" text,
	"listed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "accreditation_records" ADD CONSTRAINT "accreditation_records_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."providers"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "records_provider_idx" ON "accreditation_records" USING btree ("provider_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "enquiries_email_created_idx" ON "enquiries" USING btree ("email","created_at");
