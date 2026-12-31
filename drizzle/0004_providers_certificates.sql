DO $$ BEGIN
 CREATE TYPE "public"."certificate_status" AS ENUM('issued', 'replaced', 'revoked');
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."provider_billing" AS ENUM('free', 'per_certificate', 'per_batch');
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."provider_file_kind" AS ENUM('logo', 'agreement', 'resource');
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."provider_payment" AS ENUM('due', 'paid');
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."provider_stage" AS ENUM('applied', 'pending_payment', 'active', 'accredited', 'suspended', 'rejected');
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "certificate_batches" (
	"id" uuid PRIMARY KEY NOT NULL,
	"provider_id" uuid NOT NULL,
	"record_id" uuid NOT NULL,
	"issued_by" text NOT NULL,
	"skipped" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "learner_certificates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" text NOT NULL,
	"batch_id" uuid NOT NULL,
	"provider_id" uuid NOT NULL,
	"record_id" uuid NOT NULL,
	"learner" text NOT NULL,
	"hours" numeric(6, 2),
	"title" text NOT NULL,
	"provider" text NOT NULL,
	"reference" text NOT NULL,
	"completed_on" date NOT NULL,
	"issued_on" date NOT NULL,
	"status" "certificate_status" DEFAULT 'issued' NOT NULL,
	"status_reason" text,
	"status_at" timestamp with time zone,
	"replaced_by" text,
	"paid" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learner_certificates_number_unique" UNIQUE("number")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "provider_file_data" (
	"file_id" uuid PRIMARY KEY NOT NULL,
	"data" "bytea" NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "provider_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "provider_file_kind" NOT NULL,
	"provider_id" uuid,
	"title" text NOT NULL,
	"title_ar" text,
	"description" text,
	"name" text NOT NULL,
	"mime" text NOT NULL,
	"size" integer NOT NULL,
	"approved" boolean DEFAULT true NOT NULL,
	"uploaded_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN IF NOT EXISTS "organisation_id" uuid;
--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN IF NOT EXISTS "kind" "org_kind" DEFAULT 'organisation' NOT NULL;
--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN IF NOT EXISTS "stage" "provider_stage" DEFAULT 'applied' NOT NULL;
--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN IF NOT EXISTS "active" boolean DEFAULT true NOT NULL;
--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN IF NOT EXISTS "payment" "provider_payment" DEFAULT 'due' NOT NULL;
--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN IF NOT EXISTS "billing" "provider_billing" DEFAULT 'free' NOT NULL;
--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN IF NOT EXISTS "number" text;
--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN IF NOT EXISTS "accredited_on" date;
--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN IF NOT EXISTS "accredited_until" date;
--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN IF NOT EXISTS "contact_name" text;
--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN IF NOT EXISTS "email" text;
--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN IF NOT EXISTS "phone" text;
--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN IF NOT EXISTS "notes" text;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "certificate_batches" ADD CONSTRAINT "certificate_batches_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."providers"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "certificate_batches" ADD CONSTRAINT "certificate_batches_record_id_accreditation_records_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."accreditation_records"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "certificate_batches" ADD CONSTRAINT "certificate_batches_issued_by_app_users_id_fk" FOREIGN KEY ("issued_by") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "learner_certificates" ADD CONSTRAINT "learner_certificates_batch_id_certificate_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."certificate_batches"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "learner_certificates" ADD CONSTRAINT "learner_certificates_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."providers"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "learner_certificates" ADD CONSTRAINT "learner_certificates_record_id_accreditation_records_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."accreditation_records"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "provider_file_data" ADD CONSTRAINT "provider_file_data_file_id_provider_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."provider_files"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "provider_files" ADD CONSTRAINT "provider_files_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."providers"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "provider_files" ADD CONSTRAINT "provider_files_uploaded_by_app_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "certificate_batches_provider_idx" ON "certificate_batches" USING btree ("provider_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "learner_certificates_provider_idx" ON "learner_certificates" USING btree ("provider_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "learner_certificates_record_idx" ON "learner_certificates" USING btree ("record_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "learner_certificates_batch_idx" ON "learner_certificates" USING btree ("batch_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "provider_files_idx" ON "provider_files" USING btree ("kind","provider_id");
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "providers" ADD CONSTRAINT "providers_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "providers" ADD CONSTRAINT "providers_organisation_id_unique" UNIQUE("organisation_id");
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "providers" ADD CONSTRAINT "providers_number_unique" UNIQUE("number");
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null;
END $$;
--> statement-breakpoint
-- Providers that already have accredited activities are accredited for as long as those run.
UPDATE "providers" p SET "stage" = 'accredited', "accredited_on" = r.a, "accredited_until" = r.b
FROM (SELECT "provider_id", min("issued_on") a, max("expires_on") b FROM "accreditation_records" GROUP BY 1) r
WHERE r."provider_id" = p."id" AND p."stage" = 'applied';
--> statement-breakpoint
-- Every client account shows in the list of providers.
INSERT INTO "providers" ("name", "country", "website", "phone", "kind", "organisation_id")
SELECT o."legal_name", o."country", o."website", o."phone", o."kind", o."id" FROM "organisations" o
WHERE NOT EXISTS (SELECT 1 FROM "providers" p WHERE p."organisation_id" = o."id");
