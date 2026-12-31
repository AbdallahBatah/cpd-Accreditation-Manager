CREATE TYPE "public"."charge_basis" AS ENUM('package', 'certificates', 'batches', 'courses', 'learners');--> statement-breakpoint
CREATE TYPE "public"."course_request_state" AS ENUM('sent', 'accepted', 'papers', 'invoiced', 'active', 'declined', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."resource_audience" AS ENUM('staff', 'chosen', 'accredited', 'all');--> statement-breakpoint
CREATE TYPE "public"."resource_section" AS ENUM('applications', 'policies', 'course_info', 'assessments', 'consent', 'communications', 'general');--> statement-breakpoint
CREATE TYPE "public"."resource_state" AS ENUM('sent', 'returned', 'accepted', 'redo');--> statement-breakpoint
CREATE TYPE "public"."resource_use" AS ENUM('read', 'fill', 'upload');--> statement-breakpoint
CREATE TABLE "course_requests" (
	"id" uuid PRIMARY KEY NOT NULL,
	"provider_id" uuid NOT NULL,
	"title" text NOT NULL,
	"category" text NOT NULL,
	"hours" numeric(6, 2) NOT NULL,
	"delivery_mode" text,
	"language" text,
	"trainers" text,
	"learners" integer,
	"starts_on" date,
	"about" text NOT NULL,
	"state" "course_request_state" DEFAULT 'sent' NOT NULL,
	"staff_note" text,
	"invoice_id" uuid,
	"record_id" uuid,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"changed_by" text,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "library_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"resource_id" uuid NOT NULL,
	"provider_id" uuid NOT NULL,
	"state" "resource_state" DEFAULT 'sent' NOT NULL,
	"note" text,
	"due_on" date,
	"file_id" uuid,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	"sent_by" text,
	"returned_at" timestamp with time zone,
	"returned_by" text,
	"checked_at" timestamp with time zone,
	"checked_by" text
);
--> statement-breakpoint
CREATE TABLE "library_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text,
	"section" "resource_section" DEFAULT 'general' NOT NULL,
	"use" "resource_use" DEFAULT 'read' NOT NULL,
	"audience" "resource_audience" DEFAULT 'staff' NOT NULL,
	"required" boolean DEFAULT false NOT NULL,
	"title" text NOT NULL,
	"title_ar" text,
	"description" text,
	"description_ar" text,
	"file_id" uuid,
	"file_ar_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "learner_certificates" ADD COLUMN "started_on" date;--> statement-breakpoint
ALTER TABLE "learner_certificates" ADD COLUMN "days" integer;--> statement-breakpoint
ALTER TABLE "provider_charges" ADD COLUMN "basis" charge_basis;--> statement-breakpoint
ALTER TABLE "provider_charges" ADD COLUMN "units" integer;--> statement-breakpoint
ALTER TABLE "provider_charges" ADD COLUMN "period" date;--> statement-breakpoint
ALTER TABLE "accreditation_packages" ADD COLUMN "courses" integer;--> statement-breakpoint
ALTER TABLE "accreditation_packages" ADD COLUMN "people" integer;--> statement-breakpoint
ALTER TABLE "provider_files" ADD COLUMN "request_id" uuid;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "charge_by" charge_basis;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "unit_price" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "unit_currency" text;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "course_limit" integer;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "people_limit" integer;--> statement-breakpoint
ALTER TABLE "course_requests" ADD CONSTRAINT "course_requests_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."providers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_requests" ADD CONSTRAINT "course_requests_invoice_id_provider_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."provider_invoices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_requests" ADD CONSTRAINT "course_requests_record_id_accreditation_records_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."accreditation_records"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_requests" ADD CONSTRAINT "course_requests_created_by_app_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_requests" ADD CONSTRAINT "course_requests_changed_by_app_users_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_items" ADD CONSTRAINT "library_items_resource_id_library_entries_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."library_entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_items" ADD CONSTRAINT "library_items_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."providers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_items" ADD CONSTRAINT "library_items_file_id_provider_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."provider_files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_items" ADD CONSTRAINT "library_items_sent_by_app_users_id_fk" FOREIGN KEY ("sent_by") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_items" ADD CONSTRAINT "library_items_returned_by_app_users_id_fk" FOREIGN KEY ("returned_by") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_items" ADD CONSTRAINT "library_items_checked_by_app_users_id_fk" FOREIGN KEY ("checked_by") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_entries" ADD CONSTRAINT "library_entries_file_id_provider_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."provider_files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_entries" ADD CONSTRAINT "library_entries_file_ar_id_provider_files_id_fk" FOREIGN KEY ("file_ar_id") REFERENCES "public"."provider_files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "course_requests_provider_idx" ON "course_requests" USING btree ("provider_id");--> statement-breakpoint
CREATE INDEX "course_requests_state_idx" ON "course_requests" USING btree ("state");--> statement-breakpoint
CREATE UNIQUE INDEX "library_items_one_idx" ON "library_items" USING btree ("resource_id","provider_id");--> statement-breakpoint
CREATE INDEX "library_items_provider_idx" ON "library_items" USING btree ("provider_id");--> statement-breakpoint
CREATE INDEX "library_entries_code_idx" ON "library_entries" USING btree ("code");--> statement-breakpoint
ALTER TABLE "provider_files" ADD CONSTRAINT "provider_files_request_id_course_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."course_requests"("id") ON DELETE no action ON UPDATE no action;