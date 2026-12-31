import { sql } from 'drizzle-orm';
import { type AnyPgColumn, boolean, customType, date, index, integer, jsonb, numeric, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

const bytea = customType<{ data: Buffer }>({ dataType: () => 'bytea' });
export const orgKind = pgEnum('org_kind', ['organisation', 'individual']);
export const enquiryKind = pgEnum('enquiry_kind', ['quotation', 'question', 'renewal', 'record', 'complaint', 'appeal', 'privacy']);
export const enquiryStatus = pgEnum('enquiry_status', ['new', 'in_progress', 'closed']);
export const recordStatus = pgEnum('record_status', ['active', 'suspended', 'withdrawn', 'expired']);

export type CertificateExtras = { trainers?: string[]; partner?: string; statement?: string; details?: [string, string][]; signers?: { id: string; name: string; role: string | null }[] };

export const enquiries = pgTable(
  'enquiries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    language: text('language').notNull(),
    kind: enquiryKind('kind').notNull(),
    status: enquiryStatus('status').notNull().default('new'),
    name: text('name').notNull(),
    email: text('email').notNull(),
    organisation: text('organisation'),
    country: text('country'),
    services: text('services').array().notNull().default([]),
    activityCount: integer('activity_count'),
    message: text('message').notNull(),
    // The member of staff who looks after it, and a referral code the person typed or arrived with.
    ownerId: text('owner_id').references((): AnyPgColumn => users.id),
    referral: text('referral'),
  },
  (t) => [index('enquiries_email_created_idx').on(t.email, t.createdAt)],
);

// Where a provider stands. The company's earlier program used the same steps.
export const providerStage = pgEnum('provider_stage', ['applied', 'pending_payment', 'active', 'accredited', 'suspended', 'rejected']);
export const providerPayment = pgEnum('provider_payment', ['due', 'paid']);
export const providerBilling = pgEnum('provider_billing', ['free', 'per_certificate', 'per_batch']);
export const certificateStatus = pgEnum('certificate_status', ['issued', 'replaced', 'revoked']);

export const providers = pgTable('providers', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  nameAr: text('name_ar'),
  country: text('country').notNull(),
  website: text('website'),
  // A provider appears in the public directory only after it has agreed to be listed.
  listed: boolean('listed').notNull().default(false),
  // The client account that signs in for this provider.
  organisationId: uuid('organisation_id').unique().references((): AnyPgColumn => organisations.id),
  kind: orgKind('kind').notNull().default('organisation'),
  stage: providerStage('stage').notNull().default('applied'),
  active: boolean('active').notNull().default(true),
  payment: providerPayment('payment').notNull().default('due'),
  billing: providerBilling('billing').notNull().default('free'),
  number: text('number').unique(),
  accreditedOn: date('accredited_on'),
  accreditedUntil: date('accredited_until'),
  contactName: text('contact_name'),
  email: text('email'),
  phone: text('phone'),
  address: text('address'),
  registrationNumber: text('registration_number'),
  notes: text('notes'),
  // The member of staff who looks after this company. It gives them no extra permission.
  ownerId: text('owner_id').references((): AnyPgColumn => users.id),
  referralCode: text('referral_code').unique(),
  referredBy: uuid('referred_by').references((): AnyPgColumn => providers.id),
  // When the referring company got its discount for this one.
  referralRewardedAt: timestamp('referral_rewarded_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const accreditationRecords = pgTable(
  'accreditation_records',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reference: text('reference').notNull().unique(),
    providerId: uuid('provider_id').notNull().references(() => providers.id),
    title: text('title').notNull(),
    category: text('category').notNull(),
    deliveryMode: text('delivery_mode'),
    cpdHours: numeric('cpd_hours', { precision: 6, scale: 2 }),
    issuedOn: date('issued_on').notNull(),
    expiresOn: date('expires_on').notNull(),
    status: recordStatus('status').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('records_provider_idx').on(t.providerId)],
);

// One form sent once. Sending the same form again finds the same batch, so nothing is issued twice.
export const certificateBatches = pgTable('certificate_batches', {
  id: uuid('id').primaryKey(),
  providerId: uuid('provider_id').notNull().references(() => providers.id),
  recordId: uuid('record_id').notNull().references(() => accreditationRecords.id),
  issuedBy: text('issued_by').notNull().references((): AnyPgColumn => users.id),
  skipped: integer('skipped').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('certificate_batches_provider_idx').on(t.providerId)]);

// Title, provider and reference are copied in, so a certificate always shows what was true when it was issued.
// Not called "certificates", because the earlier program has a table with that name.
export const certificates = pgTable('learner_certificates', {
  id: uuid('id').primaryKey().defaultRandom(),
  number: text('number').notNull().unique(),
  batchId: uuid('batch_id').notNull().references(() => certificateBatches.id),
  providerId: uuid('provider_id').notNull().references(() => providers.id),
  recordId: uuid('record_id').notNull().references(() => accreditationRecords.id),
  learner: text('learner').notNull(),
  hours: numeric('hours', { precision: 6, scale: 2 }),
  title: text('title').notNull(),
  provider: text('provider').notNull(),
  reference: text('reference').notNull(),
  completedOn: date('completed_on').notNull(),
  issuedOn: date('issued_on').notNull(),
  status: certificateStatus('status').notNull().default('issued'),
  statusReason: text('status_reason'),
  statusAt: timestamp('status_at', { withTimezone: true }),
  replacedBy: text('replaced_by'),
  paid: boolean('paid').notNull().default(true),
  // What the provider chose to add, kept as it was on the day of issue.
  extras: jsonb('extras').$type<CertificateExtras>(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('learner_certificates_provider_idx').on(t.providerId, t.createdAt), index('learner_certificates_record_idx').on(t.recordId), index('learner_certificates_batch_idx').on(t.batchId)]);

// Signatures a provider can put on its certificates. One that is removed stays for the certificates that already show it.
export const providerSignatures = pgTable('provider_signatures', {
  id: uuid('id').primaryKey().defaultRandom(),
  providerId: uuid('provider_id').notNull().references(() => providers.id),
  name: text('name').notNull(),
  role: text('role'),
  // Without a picture the certificate has an empty line to sign by hand.
  data: bytea('data'),
  addedBy: text('added_by').notNull().references((): AnyPgColumn => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  removedAt: timestamp('removed_at', { withTimezone: true }),
}, (t) => [index('provider_signatures_provider_idx').on(t.providerId)]);

// Logos, signed agreements and library documents.
export const providerFileKind = pgEnum('provider_file_kind', ['logo', 'agreement', 'resource', 'file']);
export const providerFiles = pgTable('provider_files', {
  id: uuid('id').primaryKey().defaultRandom(),
  kind: providerFileKind('kind').notNull(),
  // Library documents belong to nobody.
  providerId: uuid('provider_id').references(() => providers.id),
  title: text('title').notNull(),
  titleAr: text('title_ar'),
  description: text('description'),
  name: text('name').notNull(),
  mime: text('mime').notNull(),
  size: integer('size').notNull(),
  // A new logo waits until staff have looked at it.
  approved: boolean('approved').notNull().default(true),
  // Whether the provider can see it in its own account.
  shared: boolean('shared').notNull().default(true),
  uploadedBy: text('uploaded_by').notNull().references((): AnyPgColumn => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('provider_files_idx').on(t.kind, t.providerId)]);

export const providerFileData = pgTable('provider_file_data', {
  fileId: uuid('file_id').primaryKey().references(() => providerFiles.id, { onDelete: 'cascade' }),
  data: bytea('data').notNull(),
});

// ---------- Money ----------
// Kept by hand: nothing here takes a payment. An amount to collect belongs to a provider and may be put on one final invoice.
// What a provider owes is always the sum of its amounts less the sum of its payments, so nothing is counted twice.

export const invoiceKind = pgEnum('invoice_kind', ['proforma', 'final']);
export const chargeKind = pgEnum('charge_kind', ['accreditation', 'renewal', 'certificates', 'other', 'vat']);
export const paymentMethod = pgEnum('payment_method', ['bank', 'cash', 'card', 'cheque', 'other']);
export type InvoiceLine = { text: string; amount: string; kind: (typeof chargeKind.enumValues)[number]; charge?: string };
export type InvoiceParty = { name: string; address?: string; country?: string; number?: string; vat?: string; contact?: string; email?: string; phone?: string; bank?: string };

/** An invoice never changes after it is issued. A mistake is cancelled and a new one made, so the numbers have no gaps. */
export const invoices = pgTable('provider_invoices', {
  id: uuid('id').primaryKey(),
  kind: invoiceKind('kind').notNull(),
  year: integer('year').notNull(),
  seq: integer('seq').notNull(),
  number: text('number').notNull().unique(),
  // The secret part of the address in the QR code.
  token: text('token').notNull().unique(),
  providerId: uuid('provider_id').notNull().references(() => providers.id),
  currency: text('currency').notNull(),
  lines: jsonb('lines').$type<InvoiceLine[]>().notNull(),
  total: numeric('total', { precision: 12, scale: 2 }).notNull(),
  seller: jsonb('seller').$type<InvoiceParty>().notNull(),
  buyer: jsonb('buyer').$type<InvoiceParty>().notNull(),
  note: text('note'),
  issuedOn: date('issued_on').notNull(),
  dueOn: date('due_on'),
  // The final invoice made from this proforma.
  finalId: uuid('final_id').references((): AnyPgColumn => invoices.id),
  createdBy: text('created_by').notNull().references((): AnyPgColumn => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
  cancelReason: text('cancel_reason'),
}, (t) => [uniqueIndex('provider_invoices_seq_idx').on(t.kind, t.year, t.seq), index('provider_invoices_provider_idx').on(t.providerId)]);

export const charges = pgTable('provider_charges', {
  id: uuid('id').primaryKey(),
  providerId: uuid('provider_id').notNull().references(() => providers.id),
  kind: chargeKind('kind').notNull(),
  label: text('label').notNull(),
  amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
  currency: text('currency').notNull(),
  dueOn: date('due_on'),
  invoiceId: uuid('invoice_id').references(() => invoices.id),
  // Written on the invoice itself, so it goes away if the invoice is cancelled.
  fromInvoice: boolean('from_invoice').notNull().default(false),
  createdBy: text('created_by').notNull().references((): AnyPgColumn => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  removedAt: timestamp('removed_at', { withTimezone: true }),
}, (t) => [index('provider_charges_provider_idx').on(t.providerId), index('provider_charges_invoice_idx').on(t.invoiceId)]);

export const payments = pgTable('provider_payments', {
  id: uuid('id').primaryKey(),
  providerId: uuid('provider_id').notNull().references(() => providers.id),
  invoiceId: uuid('invoice_id').references(() => invoices.id),
  amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
  currency: text('currency').notNull(),
  paidOn: date('paid_on').notNull(),
  method: paymentMethod('method').notNull(),
  reference: text('reference'),
  recordedBy: text('recorded_by').notNull().references((): AnyPgColumn => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  voidedAt: timestamp('voided_at', { withTimezone: true }),
  voidReason: text('void_reason'),
}, (t) => [index('provider_payments_provider_idx').on(t.providerId), index('provider_payments_invoice_idx').on(t.invoiceId), index('provider_payments_paid_idx').on(t.paidOn)]);

// ---------- Accounts ----------

const at = (name: string) => timestamp(name, { withTimezone: true });

export const userKind = pgEnum('user_kind', ['client', 'staff']);
export const clientRole = pgEnum('client_role', ['owner', 'editor', 'finance', 'reader']);
export const staffRole = pgEnum('staff_role', ['sales', 'finance', 'administration', 'system']);
export const tokenPurpose = pgEnum('token_purpose', ['confirm_email', 'reset_password', 'staff_invite', 'client_invite']);

// The next five tables are read and written by the sign-in library (see src/lib/auth.ts), so their field names must not change.
// Named app_users because the company's earlier program may have left a table called users in the same database.
export const users = pgTable('app_users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow(),
  twoFactorEnabled: boolean('two_factor_enabled').notNull().default(false),
  kind: userKind('kind').notNull().default('client'),
  language: text('language').notNull().default('en'),
  disabledAt: at('disabled_at'),
});

export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(),
  token: text('token').notNull().unique(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: at('expires_at').notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (t) => [index('sessions_user_idx').on(t.userId)]);

export const credentials = pgTable('credentials', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: at('access_token_expires_at'),
  refreshTokenExpiresAt: at('refresh_token_expires_at'),
  scope: text('scope'),
  password: text('password'),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (t) => [uniqueIndex('credentials_user_provider_idx').on(t.userId, t.providerId)]);

export const verifications = pgTable('verifications', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: at('expires_at').notNull(),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (t) => [index('verifications_identifier_idx').on(t.identifier)]);

export const twoFactors = pgTable('two_factors', {
  id: text('id').primaryKey(),
  secret: text('secret').notNull(),
  backupCodes: text('backup_codes').notNull(),
  userId: text('user_id').notNull().unique().references(() => users.id, { onDelete: 'cascade' }),
  verified: boolean('verified').default(true),
  failedVerificationCount: integer('failed_verification_count').default(0),
  lockedUntil: at('locked_until'),
});

/** A client: a company, or a person applying in their own name. Being here does not mean being accredited. */
export const organisations = pgTable('organisations', {
  id: uuid('id').primaryKey().defaultRandom(),
  kind: orgKind('kind').notNull(),
  legalName: text('legal_name').notNull(),
  country: text('country').notNull(),
  registrationNumber: text('registration_number'),
  // Why there is no registration number or LinkedIn profile. Staff review these.
  registrationException: text('registration_exception'),
  linkedin: text('linkedin'),
  linkedinException: text('linkedin_exception'),
  instagram: text('instagram'),
  address: text('address'),
  website: text('website'),
  phone: text('phone'),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow(),
});

export const memberships = pgTable('memberships', {
  id: uuid('id').primaryKey().defaultRandom(),
  organisationId: uuid('organisation_id').notNull().references(() => organisations.id),
  userId: text('user_id').notNull().references(() => users.id),
  role: clientRole('role').notNull(),
  jobTitle: text('job_title'),
  createdAt: at('created_at').notNull().defaultNow(),
  revokedAt: at('revoked_at'),
}, (t) => [uniqueIndex('memberships_org_user_idx').on(t.organisationId, t.userId), index('memberships_user_idx').on(t.userId)]);

export const staffMembers = pgTable('staff_members', {
  userId: text('user_id').primaryKey().references(() => users.id),
  roles: staffRole('roles').array().notNull(),
  createdAt: at('created_at').notNull().defaultNow(),
});

/** What a person agreed to, and which wording they saw. Rows are added, never changed. */
export const consents = pgTable('consents', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').notNull().references(() => users.id),
  document: text('document').notNull(),
  version: text('version').notNull(),
  granted: boolean('granted').notNull(),
  language: text('language').notNull(),
  createdAt: at('created_at').notNull().defaultNow(),
}, (t) => [index('consents_user_idx').on(t.userId)]);

/** One-use links sent by email. Only a hash is stored, so the table cannot be used to open an account. */
export const emailTokens = pgTable('email_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  purpose: tokenPurpose('purpose').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: at('expires_at').notNull(),
  usedAt: at('used_at'),
  createdAt: at('created_at').notNull().defaultNow(),
}, (t) => [index('email_tokens_user_idx').on(t.userId, t.purpose)]);

/** Counts recent tries so that guessing and flooding can be slowed down. */
export const attempts = pgTable('attempts', {
  id: uuid('id').primaryKey().defaultRandom(),
  key: text('key').notNull(),
  createdAt: at('created_at').notNull().defaultNow(),
}, (t) => [index('attempts_key_idx').on(t.key, t.createdAt)]);

/** Delivery log. The text of the message and its links are never stored. */
export const outboundEmails = pgTable('outbound_emails', {
  id: uuid('id').primaryKey().defaultRandom(),
  recipient: text('recipient').notNull(),
  template: text('template').notNull(),
  language: text('language').notNull(),
  sent: boolean('sent').notNull(),
  error: text('error'),
  createdAt: at('created_at').notNull().defaultNow(),
});

/** Who did what, and when. The database refuses changes and deletions (see drizzle/0001_accounts.sql). */
export const auditEvents = pgTable('audit_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  createdAt: at('created_at').notNull().defaultNow(),
  actorId: text('actor_id'),
  action: text('action').notNull(),
  subjectId: text('subject_id'),
  detail: jsonb('detail').$type<Record<string, unknown>>(),
}, (t) => [index('audit_events_created_idx').on(t.createdAt)]);

// ---------- Accreditation applications ----------
// Nothing in these tables grants accreditation. The furthest an application can go is "complete".

export const applicationStatus = pgEnum('application_status', ['draft', 'awaiting_quote', 'ready', 'submitted', 'needs_items', 'complete', 'cancelled']);
export const scanResult = pgEnum('scan_result', ['pending', 'clean', 'infected']);

// The company's earlier program has a table called accreditation_applications, so that name must stay unused.
export const applications = pgTable('applications', {
  id: uuid('id').primaryKey().defaultRandom(),
  // An internal number for conversations. It is never an accreditation reference.
  number: integer('number').notNull().generatedAlwaysAsIdentity({ startWith: 1001 }).unique(),
  organisationId: uuid('organisation_id').notNull().references(() => organisations.id),
  status: applicationStatus('status').notNull().default('draft'),
  createdBy: text('created_by').notNull().references(() => users.id),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow(),
  submittedAt: at('submitted_at'),
  completedAt: at('completed_at'),
  cancelReason: text('cancel_reason'),
}, (t) => [
  index('applications_org_idx').on(t.organisationId), index('applications_status_idx').on(t.status, t.updatedAt),
  uniqueIndex('applications_one_unsent_idx').on(t.organisationId).where(sql`status in ('draft', 'awaiting_quote', 'ready')`),
]);

export const activities = pgTable('application_activities', {
  id: uuid('id').primaryKey().defaultRandom(),
  applicationId: uuid('application_id').notNull().references(() => applications.id),
  category: text('category').notNull(),
  title: text('title').notNull(),
  // The edition of the form this activity was started on (src/content/application-forms.ts).
  formVersion: text('form_version').notNull(),
  answers: jsonb('answers').$type<Record<string, string>>().notNull().default({}),
  // Why an evidence item has no file, in the client's words.
  reasons: jsonb('reasons').$type<Record<string, string>>().notNull().default({}),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow(),
  removedAt: at('removed_at'),
}, (t) => [index('activities_application_idx').on(t.applicationId)]);

/** One row per upload. A file that is replaced or removed stays here, so what was sent can always be shown. */
export const evidenceFiles = pgTable('evidence_files', {
  id: uuid('id').primaryKey().defaultRandom(),
  activityId: uuid('activity_id').notNull().references(() => activities.id),
  item: text('item').notNull(),
  name: text('name').notNull(),
  mime: text('mime').notNull(),
  size: integer('size').notNull(),
  sha256: text('sha256').notNull(),
  scan: scanResult('scan').notNull().default('pending'),
  uploadedBy: text('uploaded_by').notNull().references(() => users.id),
  createdAt: at('created_at').notNull().defaultNow(),
  removedAt: at('removed_at'),
}, (t) => [index('evidence_activity_idx').on(t.activityId)]);

/** File contents live apart so that ordinary queries never load them. Infected files have no row here. */
export const evidenceData = pgTable('evidence_data', {
  fileId: uuid('file_id').primaryKey().references(() => evidenceFiles.id),
  data: bytea('data').notNull(),
});

/** What was sent, exactly as it was. The database refuses changes and deletions (see drizzle/0002_applications.sql). */
export const submissions = pgTable('application_submissions', {
  id: uuid('id').primaryKey().defaultRandom(),
  applicationId: uuid('application_id').notNull().references(() => applications.id),
  revision: integer('revision').notNull(),
  snapshot: jsonb('snapshot').$type<Record<string, unknown>>().notNull(),
  submittedBy: text('submitted_by').notNull().references(() => users.id),
  createdAt: at('created_at').notNull().defaultNow(),
}, (t) => [uniqueIndex('submissions_revision_idx').on(t.applicationId, t.revision)]);

/** Finance's record that the money side is settled for one exact set of activities. */
export const settlements = pgTable('application_settlements', {
  id: uuid('id').primaryKey().defaultRandom(),
  applicationId: uuid('application_id').notNull().references(() => applications.id),
  scope: text('scope').notNull(),
  note: text('note').notNull(),
  recordedBy: text('recorded_by').notNull().references(() => users.id),
  createdAt: at('created_at').notNull().defaultNow(),
  voidedAt: at('voided_at'),
}, (t) => [uniqueIndex('settlements_one_valid_idx').on(t.applicationId).where(sql`voided_at is null`)]);

/** Something the administration needs from the client. Unsent rows are visible to staff only. */
export const clarifications = pgTable('application_clarifications', {
  id: uuid('id').primaryKey().defaultRandom(),
  applicationId: uuid('application_id').notNull().references(() => applications.id),
  activityId: uuid('activity_id').references(() => activities.id),
  request: text('request').notNull(),
  requestedBy: text('requested_by').notNull().references(() => users.id),
  createdAt: at('created_at').notNull().defaultNow(),
  dueOn: date('due_on'),
  sentAt: at('sent_at'),
  reply: text('reply'),
  repliedBy: text('replied_by').references(() => users.id),
  repliedAt: at('replied_at'),
  settledAt: at('settled_at'),
}, (t) => [index('clarifications_application_idx').on(t.applicationId)]);

// ---------- Site content managed by staff ----------

/** New wording for a text that is part of the site. The original stays in the code, so it can always be restored. */
export const siteTexts = pgTable('site_texts', {
  key: text('key').primaryKey(),
  en: text('en').notNull(),
  ar: text('ar').notNull(),
  updatedBy: text('updated_by').references(() => users.id),
  updatedAt: at('updated_at').notNull().defaultNow(),
});

/** Contact details and similar single values. */
export const siteSettings = pgTable('site_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: at('updated_at').notNull().defaultNow(),
});

/** Pages and questions that staff add. `kind` is "page" or "question"; for a question the title is the question and the body the answer. */
export const siteEntries = pgTable('site_entries', {
  id: uuid('id').primaryKey().defaultRandom(),
  kind: text('kind').notNull(),
  slug: text('slug').unique(),
  titleEn: text('title_en').notNull(),
  titleAr: text('title_ar').notNull(),
  leadEn: text('lead_en').notNull().default(''),
  leadAr: text('lead_ar').notNull().default(''),
  bodyEn: text('body_en').notNull(),
  bodyAr: text('body_ar').notNull(),
  position: integer('position').notNull().default(0),
  published: boolean('published').notNull().default(false),
  inFooter: boolean('in_footer').notNull().default(false),
  updatedBy: text('updated_by').references(() => users.id),
  createdAt: at('created_at').notNull().defaultNow(),
  updatedAt: at('updated_at').notNull().defaultNow(),
});
