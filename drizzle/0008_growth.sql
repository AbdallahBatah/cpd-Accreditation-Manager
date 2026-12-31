CREATE TYPE "public"."agreement_state" AS ENUM('sent', 'signed', 'declined', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."contact_kind" AS ENUM('note', 'call', 'meeting', 'whatsapp', 'email');--> statement-breakpoint
CREATE TYPE "public"."design_state" AS ENUM('waiting', 'approved', 'off');--> statement-breakpoint
CREATE TYPE "public"."lead_stage" AS ENUM('new', 'contacted', 'interested', 'proposal', 'won', 'lost');--> statement-breakpoint
CREATE TYPE "public"."message_kind" AS ENUM('text', 'internal', 'call');--> statement-breakpoint
CREATE TABLE "agreement_texts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "signed_agreements" (
	"id" uuid PRIMARY KEY NOT NULL,
	"number" text NOT NULL,
	"provider_id" uuid NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"fingerprint" text NOT NULL,
	"state" "agreement_state" DEFAULT 'sent' NOT NULL,
	"sent_by" text NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	"signed_by" text,
	"signed_name" text,
	"signed_role" text,
	"signature" "bytea",
	"closed_at" timestamp with time zone,
	"reason" text,
	CONSTRAINT "signed_agreements_number_unique" UNIQUE("number")
);
--> statement-breakpoint
CREATE TABLE "contact_log" (
	"id" uuid PRIMARY KEY NOT NULL,
	"kind" "contact_kind" NOT NULL,
	"provider_id" uuid,
	"enquiry_id" uuid,
	"body" text NOT NULL,
	"minutes" integer,
	"happened_on" date NOT NULL,
	"author_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conversations" (
	"provider_id" uuid PRIMARY KEY NOT NULL,
	"last_at" timestamp with time zone DEFAULT now() NOT NULL,
	"staff_unread" boolean DEFAULT false NOT NULL,
	"client_unread" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "certificate_designs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"html" text NOT NULL,
	"provider_id" uuid,
	"state" "design_state" DEFAULT 'waiting' NOT NULL,
	"added_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invoice_instalments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invoice_id" uuid NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"due_on" date NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conversation_messages" (
	"id" uuid PRIMARY KEY NOT NULL,
	"provider_id" uuid NOT NULL,
	"author_id" text NOT NULL,
	"from_staff" boolean NOT NULL,
	"kind" "message_kind" DEFAULT 'text' NOT NULL,
	"body" text NOT NULL,
	"link" text,
	"call_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "accreditation_packages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"certificates" integer,
	"per_learner" integer,
	"price" numeric(12, 2),
	"currency" text DEFAULT 'GBP' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"removed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "sent_reminders" (
	"key" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "course_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"record_id" uuid NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"hours" text,
	"online" boolean DEFAULT false NOT NULL,
	"place" text,
	"language" text,
	"added_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "learner_surveys" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"certificate_id" uuid NOT NULL,
	"provider_id" uuid NOT NULL,
	"record_id" uuid NOT NULL,
	"company" integer NOT NULL,
	"trainer" integer,
	"icpd" integer,
	"comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learner_surveys_certificate_id_unique" UNIQUE("certificate_id")
);
--> statement-breakpoint
CREATE TABLE "staff_tasks" (
	"id" uuid PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"due_on" date NOT NULL,
	"assignee_id" text,
	"provider_id" uuid,
	"enquiry_id" uuid,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"done_at" timestamp with time zone,
	"done_by" text
);
--> statement-breakpoint
ALTER TABLE "provider_payments" ALTER COLUMN "recorded_by" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "accreditation_records" ADD COLUMN "cert_limit" integer;--> statement-breakpoint
ALTER TABLE "accreditation_records" ADD COLUMN "price" numeric(10, 2);--> statement-breakpoint
ALTER TABLE "accreditation_records" ADD COLUMN "currency" text;--> statement-breakpoint
ALTER TABLE "accreditation_records" ADD COLUMN "about" text;--> statement-breakpoint
ALTER TABLE "accreditation_records" ADD COLUMN "booking_url" text;--> statement-breakpoint
ALTER TABLE "learner_certificates" ADD COLUMN "template" text;--> statement-breakpoint
ALTER TABLE "learner_certificates" ADD COLUMN "learner_email" text;--> statement-breakpoint
ALTER TABLE "learner_certificates" ADD COLUMN "email_wanted" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "learner_certificates" ADD COLUMN "emailed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "stage" "lead_stage" DEFAULT 'new' NOT NULL;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "stage_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "phone" text;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "value" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "currency" text;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "lost_reason" text;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "provider_id" uuid;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "added_by" text;--> statement-breakpoint
ALTER TABLE "provider_payments" ADD COLUMN "external_id" text;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "cert_limit" integer;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "learner_limit" integer;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "package_name" text;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "template" text;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "about" text;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "about_ar" text;--> statement-breakpoint
ALTER TABLE "agreement_texts" ADD CONSTRAINT "agreement_texts_updated_by_app_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "signed_agreements" ADD CONSTRAINT "signed_agreements_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."providers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "signed_agreements" ADD CONSTRAINT "signed_agreements_sent_by_app_users_id_fk" FOREIGN KEY ("sent_by") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "signed_agreements" ADD CONSTRAINT "signed_agreements_signed_by_app_users_id_fk" FOREIGN KEY ("signed_by") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_log" ADD CONSTRAINT "contact_log_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."providers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_log" ADD CONSTRAINT "contact_log_enquiry_id_enquiries_id_fk" FOREIGN KEY ("enquiry_id") REFERENCES "public"."enquiries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_log" ADD CONSTRAINT "contact_log_author_id_app_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."providers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "certificate_designs" ADD CONSTRAINT "certificate_designs_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."providers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "certificate_designs" ADD CONSTRAINT "certificate_designs_added_by_app_users_id_fk" FOREIGN KEY ("added_by") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_instalments" ADD CONSTRAINT "invoice_instalments_invoice_id_provider_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."provider_invoices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversation_messages" ADD CONSTRAINT "conversation_messages_provider_id_conversations_provider_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."conversations"("provider_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversation_messages" ADD CONSTRAINT "conversation_messages_author_id_app_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_sessions" ADD CONSTRAINT "course_sessions_record_id_accreditation_records_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."accreditation_records"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_sessions" ADD CONSTRAINT "course_sessions_added_by_app_users_id_fk" FOREIGN KEY ("added_by") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learner_surveys" ADD CONSTRAINT "learner_surveys_certificate_id_learner_certificates_id_fk" FOREIGN KEY ("certificate_id") REFERENCES "public"."learner_certificates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learner_surveys" ADD CONSTRAINT "learner_surveys_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."providers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learner_surveys" ADD CONSTRAINT "learner_surveys_record_id_accreditation_records_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."accreditation_records"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_tasks" ADD CONSTRAINT "staff_tasks_assignee_id_app_users_id_fk" FOREIGN KEY ("assignee_id") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_tasks" ADD CONSTRAINT "staff_tasks_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."providers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_tasks" ADD CONSTRAINT "staff_tasks_enquiry_id_enquiries_id_fk" FOREIGN KEY ("enquiry_id") REFERENCES "public"."enquiries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_tasks" ADD CONSTRAINT "staff_tasks_created_by_app_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_tasks" ADD CONSTRAINT "staff_tasks_done_by_app_users_id_fk" FOREIGN KEY ("done_by") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "signed_agreements_provider_idx" ON "signed_agreements" USING btree ("provider_id");--> statement-breakpoint
CREATE INDEX "contact_log_provider_idx" ON "contact_log" USING btree ("provider_id");--> statement-breakpoint
CREATE INDEX "contact_log_enquiry_idx" ON "contact_log" USING btree ("enquiry_id");--> statement-breakpoint
CREATE INDEX "contact_log_author_idx" ON "contact_log" USING btree ("author_id","created_at");--> statement-breakpoint
CREATE INDEX "conversations_last_idx" ON "conversations" USING btree ("last_at");--> statement-breakpoint
CREATE INDEX "certificate_designs_provider_idx" ON "certificate_designs" USING btree ("provider_id");--> statement-breakpoint
CREATE INDEX "invoice_instalments_invoice_idx" ON "invoice_instalments" USING btree ("invoice_id");--> statement-breakpoint
CREATE INDEX "conversation_messages_idx" ON "conversation_messages" USING btree ("provider_id","created_at");--> statement-breakpoint
CREATE INDEX "conversation_messages_author_idx" ON "conversation_messages" USING btree ("author_id","created_at");--> statement-breakpoint
CREATE INDEX "course_sessions_starts_idx" ON "course_sessions" USING btree ("starts_on");--> statement-breakpoint
CREATE INDEX "course_sessions_record_idx" ON "course_sessions" USING btree ("record_id");--> statement-breakpoint
CREATE INDEX "learner_surveys_provider_idx" ON "learner_surveys" USING btree ("provider_id");--> statement-breakpoint
CREATE INDEX "staff_tasks_assignee_idx" ON "staff_tasks" USING btree ("assignee_id","due_on");--> statement-breakpoint
CREATE INDEX "staff_tasks_provider_idx" ON "staff_tasks" USING btree ("provider_id");--> statement-breakpoint
CREATE INDEX "staff_tasks_enquiry_idx" ON "staff_tasks" USING btree ("enquiry_id");--> statement-breakpoint
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."providers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_added_by_app_users_id_fk" FOREIGN KEY ("added_by") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "learner_certificates_email_idx" ON "learner_certificates" USING btree ("learner_email");--> statement-breakpoint
ALTER TABLE "provider_payments" ADD CONSTRAINT "provider_payments_external_id_unique" UNIQUE("external_id");