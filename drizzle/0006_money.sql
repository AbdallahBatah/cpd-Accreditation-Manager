CREATE TYPE "public"."charge_kind" AS ENUM('accreditation', 'renewal', 'certificates', 'other', 'vat');--> statement-breakpoint
CREATE TYPE "public"."invoice_kind" AS ENUM('proforma', 'final');--> statement-breakpoint
CREATE TYPE "public"."payment_method" AS ENUM('bank', 'cash', 'card', 'cheque', 'other');--> statement-breakpoint
ALTER TYPE "public"."provider_file_kind" ADD VALUE 'file';--> statement-breakpoint
CREATE TABLE "provider_charges" (
	"id" uuid PRIMARY KEY NOT NULL,
	"provider_id" uuid NOT NULL,
	"kind" charge_kind NOT NULL,
	"label" text NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"currency" text NOT NULL,
	"due_on" date,
	"invoice_id" uuid,
	"from_invoice" boolean DEFAULT false NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"removed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "provider_invoices" (
	"id" uuid PRIMARY KEY NOT NULL,
	"kind" "invoice_kind" NOT NULL,
	"year" integer NOT NULL,
	"seq" integer NOT NULL,
	"number" text NOT NULL,
	"token" text NOT NULL,
	"provider_id" uuid NOT NULL,
	"currency" text NOT NULL,
	"lines" jsonb NOT NULL,
	"total" numeric(12, 2) NOT NULL,
	"seller" jsonb NOT NULL,
	"buyer" jsonb NOT NULL,
	"note" text,
	"issued_on" date NOT NULL,
	"due_on" date,
	"final_id" uuid,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"cancelled_at" timestamp with time zone,
	"cancel_reason" text,
	CONSTRAINT "provider_invoices_number_unique" UNIQUE("number"),
	CONSTRAINT "provider_invoices_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "provider_payments" (
	"id" uuid PRIMARY KEY NOT NULL,
	"provider_id" uuid NOT NULL,
	"invoice_id" uuid,
	"amount" numeric(12, 2) NOT NULL,
	"currency" text NOT NULL,
	"paid_on" date NOT NULL,
	"method" "payment_method" NOT NULL,
	"reference" text,
	"recorded_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"voided_at" timestamp with time zone,
	"void_reason" text
);
--> statement-breakpoint
ALTER TABLE "provider_files" ADD COLUMN "shared" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "address" text;--> statement-breakpoint
ALTER TABLE "providers" ADD COLUMN "registration_number" text;--> statement-breakpoint
ALTER TABLE "provider_charges" ADD CONSTRAINT "provider_charges_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."providers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_charges" ADD CONSTRAINT "provider_charges_invoice_id_provider_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."provider_invoices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_charges" ADD CONSTRAINT "provider_charges_created_by_app_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_invoices" ADD CONSTRAINT "provider_invoices_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."providers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_invoices" ADD CONSTRAINT "provider_invoices_final_id_provider_invoices_id_fk" FOREIGN KEY ("final_id") REFERENCES "public"."provider_invoices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_invoices" ADD CONSTRAINT "provider_invoices_created_by_app_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_payments" ADD CONSTRAINT "provider_payments_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."providers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_payments" ADD CONSTRAINT "provider_payments_invoice_id_provider_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."provider_invoices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_payments" ADD CONSTRAINT "provider_payments_recorded_by_app_users_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "provider_charges_provider_idx" ON "provider_charges" USING btree ("provider_id");--> statement-breakpoint
CREATE INDEX "provider_charges_invoice_idx" ON "provider_charges" USING btree ("invoice_id");--> statement-breakpoint
CREATE UNIQUE INDEX "provider_invoices_seq_idx" ON "provider_invoices" USING btree ("kind","year","seq");--> statement-breakpoint
CREATE INDEX "provider_invoices_provider_idx" ON "provider_invoices" USING btree ("provider_id");--> statement-breakpoint
CREATE INDEX "provider_payments_provider_idx" ON "provider_payments" USING btree ("provider_id");--> statement-breakpoint
CREATE INDEX "provider_payments_invoice_idx" ON "provider_payments" USING btree ("invoice_id");--> statement-breakpoint
CREATE INDEX "provider_payments_paid_idx" ON "provider_payments" USING btree ("paid_on");