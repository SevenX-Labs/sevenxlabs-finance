-- SevenX Finance: client portal tables, Row Level Security and file bucket.
--
-- Run after auth-settings.sql and BEFORE deploying the code that uses it:
--   npx prisma db execute --file prisma/sql/client-portal.sql
--
-- Safe to re-run. Adds new tables only; no existing row or column is changed.
-- Mirrors prisma/schema.prisma, so `prisma db push` afterwards is a no-op.

BEGIN;

CREATE TABLE IF NOT EXISTS "portal_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "collection_id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "expires_at" TIMESTAMPTZ(3),
    "welcome_message" TEXT NOT NULL DEFAULT 'Welcome to your project portal',
    "project_status" TEXT NOT NULL DEFAULT 'active',
    "show_payments" BOOLEAN NOT NULL DEFAULT true,
    "show_deliverables" BOOLEAN NOT NULL DEFAULT true,
    "show_milestones" BOOLEAN NOT NULL DEFAULT true,
    "show_files" BOOLEAN NOT NULL DEFAULT true,
    "allow_task_requests" BOOLEAN NOT NULL DEFAULT true,
    "allow_feedback" BOOLEAN NOT NULL DEFAULT true,
    "allow_messages" BOOLEAN NOT NULL DEFAULT true,
    "show_pay_button" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "portal_tokens_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "portal_tokens_collection_id_fkey"
      FOREIGN KEY ("collection_id") REFERENCES "Collection"("id")
      ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "portal_tokens_project_status_check" CHECK ("project_status" IN ('active', 'on_hold', 'completed'))
);

-- Added after the first release, so existing tables need it too
ALTER TABLE "portal_tokens" ADD COLUMN IF NOT EXISTS "show_tasks" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "portal_tokens"
  ADD COLUMN IF NOT EXISTS "access_code_hash" TEXT,
  ADD COLUMN IF NOT EXISTS "password_hash" TEXT,
  ADD COLUMN IF NOT EXISTS "claimed_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "client_name" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "client_email" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "show_upi" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "show_bank" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS "portal_push_devices" (
    "endpoint" TEXT NOT NULL,
    "portal_id" UUID NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "portal_push_devices_pkey" PRIMARY KEY ("endpoint"),
    CONSTRAINT "portal_push_devices_portal_id_fkey"
      FOREIGN KEY ("portal_id") REFERENCES "portal_tokens"("id")
      ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "payment_info" (
    "user_id" UUID NOT NULL,
    "upi_id" TEXT NOT NULL DEFAULT '',
    "qr_image_url" TEXT NOT NULL DEFAULT '',
    "bank_name" TEXT NOT NULL DEFAULT '',
    "account_holder" TEXT NOT NULL DEFAULT '',
    "account_number" TEXT NOT NULL DEFAULT '',
    "ifsc_code" TEXT NOT NULL DEFAULT '',
    "additional_note" TEXT NOT NULL DEFAULT '',
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_info_pkey" PRIMARY KEY ("user_id")
);

CREATE TABLE IF NOT EXISTS "portal_task_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "portal_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "priority" TEXT NOT NULL DEFAULT 'normal',
    "status" TEXT NOT NULL DEFAULT 'pending_review',
    "decline_reason" TEXT NOT NULL DEFAULT '',
    "attachment_path" TEXT,
    "attachment_name" TEXT,
    "linked_task_id" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "portal_task_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "portal_task_requests_portal_id_fkey"
      FOREIGN KEY ("portal_id") REFERENCES "portal_tokens"("id")
      ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "portal_task_requests_linked_task_id_fkey"
      FOREIGN KEY ("linked_task_id") REFERENCES "WorkspaceTask"("id")
      ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "portal_task_requests_priority_check" CHECK ("priority" IN ('low', 'normal', 'high')),
    CONSTRAINT "portal_task_requests_status_check" CHECK ("status" IN ('pending_review', 'accepted', 'in_progress', 'done', 'declined'))
);

ALTER TABLE "portal_task_requests" ADD COLUMN IF NOT EXISTS "type" TEXT NOT NULL DEFAULT 'other'
  CONSTRAINT "portal_task_requests_type_check" CHECK ("type" IN ('bug', 'feature', 'change', 'other'));

CREATE TABLE IF NOT EXISTS "portal_files" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "portal_id" UUID NOT NULL,
    "uploaded_by" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "file_path" TEXT NOT NULL,
    "file_size" INTEGER NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "portal_files_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "portal_files_portal_id_fkey"
      FOREIGN KEY ("portal_id") REFERENCES "portal_tokens"("id")
      ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "portal_files_uploaded_by_check" CHECK ("uploaded_by" IN ('client', 'admin'))
);

ALTER TABLE "portal_task_requests" ADD COLUMN IF NOT EXISTS "items" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "portal_task_requests" ADD COLUMN IF NOT EXISTS "attachments" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "portal_files" ADD COLUMN IF NOT EXISTS "purpose" TEXT NOT NULL DEFAULT 'other'
  CONSTRAINT "portal_files_purpose_check"
  CHECK ("purpose" IN ('brief', 'contract', 'assets', 'report', 'invoice', 'other'));

CREATE TABLE IF NOT EXISTS "portal_deliverables" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "portal_id" UUID NOT NULL,
    "task_id" TEXT,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'in_progress',
    "file_path" TEXT,
    "file_name" TEXT,
    "client_status" TEXT NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "portal_deliverables_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "portal_deliverables_portal_id_fkey"
      FOREIGN KEY ("portal_id") REFERENCES "portal_tokens"("id")
      ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "portal_deliverables_task_id_fkey"
      FOREIGN KEY ("task_id") REFERENCES "WorkspaceTask"("id")
      ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "portal_deliverables_status_check" CHECK ("status" IN ('in_progress', 'completed')),
    CONSTRAINT "portal_deliverables_client_status_check" CHECK ("client_status" IN ('pending', 'approved', 'changes_requested'))
);

ALTER TABLE "portal_deliverables"
  ADD COLUMN IF NOT EXISTS "file_size" INTEGER,
  ADD COLUMN IF NOT EXISTS "link_url" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "note" TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS "portal_feedback" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "portal_id" UUID NOT NULL,
    "deliverable_id" UUID NOT NULL,
    "feedback_type" TEXT NOT NULL,
    "comment" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "portal_feedback_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "portal_feedback_portal_id_fkey"
      FOREIGN KEY ("portal_id") REFERENCES "portal_tokens"("id")
      ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "portal_feedback_deliverable_id_fkey"
      FOREIGN KEY ("deliverable_id") REFERENCES "portal_deliverables"("id")
      ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "portal_feedback_feedback_type_check" CHECK ("feedback_type" IN ('approved', 'changes_requested'))
);

CREATE TABLE IF NOT EXISTS "portal_messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "portal_id" UUID NOT NULL,
    "sender" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "portal_messages_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "portal_messages_portal_id_fkey"
      FOREIGN KEY ("portal_id") REFERENCES "portal_tokens"("id")
      ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "portal_messages_sender_check" CHECK ("sender" IN ('client', 'admin'))
);

CREATE TABLE IF NOT EXISTS "portal_milestones" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "portal_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'upcoming',
    "due_date" DATE,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "portal_milestones_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "portal_milestones_portal_id_fkey"
      FOREIGN KEY ("portal_id") REFERENCES "portal_tokens"("id")
      ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "portal_milestones_status_check" CHECK ("status" IN ('done', 'in_progress', 'upcoming'))
);

CREATE TABLE IF NOT EXISTS "portal_payment_submissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "portal_id" UUID NOT NULL,
    "retainer_payment_id" TEXT,
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "payment_method" TEXT NOT NULL DEFAULT 'upi',
    "transaction_id" TEXT NOT NULL DEFAULT '',
    "screenshot_path" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending_verification',
    "rejection_reason" TEXT NOT NULL DEFAULT '',
    "submitted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verified_at" TIMESTAMPTZ(3),

    CONSTRAINT "portal_payment_submissions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "portal_payment_submissions_portal_id_fkey"
      FOREIGN KEY ("portal_id") REFERENCES "portal_tokens"("id")
      ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "portal_payment_submissions_retainer_payment_id_fkey"
      FOREIGN KEY ("retainer_payment_id") REFERENCES "RetainerPayment"("id")
      ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "portal_payment_submissions_payment_method_check" CHECK ("payment_method" IN ('upi', 'bank_transfer', 'other')),
    CONSTRAINT "portal_payment_submissions_status_check" CHECK ("status" IN ('pending_verification', 'verified', 'rejected'))
);

CREATE TABLE IF NOT EXISTS "portal_activity" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "portal_id" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "details" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "portal_activity_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "portal_activity_portal_id_fkey"
      FOREIGN KEY ("portal_id") REFERENCES "portal_tokens"("id")
      ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "portal_rate_limits" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "window_start" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "portal_rate_limits_pkey" PRIMARY KEY ("key")
);

CREATE UNIQUE INDEX IF NOT EXISTS "portal_tokens_collection_id_key" ON "portal_tokens"("collection_id");
CREATE UNIQUE INDEX IF NOT EXISTS "portal_tokens_token_key" ON "portal_tokens"("token");
CREATE UNIQUE INDEX IF NOT EXISTS "portal_tokens_slug_key" ON "portal_tokens"("slug");
CREATE UNIQUE INDEX IF NOT EXISTS "portal_task_requests_linked_task_id_key" ON "portal_task_requests"("linked_task_id");
CREATE INDEX IF NOT EXISTS "portal_task_requests_portal_id_created_at_idx" ON "portal_task_requests"("portal_id", "created_at" DESC);
CREATE INDEX IF NOT EXISTS "portal_push_devices_portal_id_idx" ON "portal_push_devices"("portal_id");
CREATE UNIQUE INDEX IF NOT EXISTS "portal_files_file_path_key" ON "portal_files"("file_path");
CREATE INDEX IF NOT EXISTS "portal_files_portal_id_created_at_idx" ON "portal_files"("portal_id", "created_at" DESC);
CREATE INDEX IF NOT EXISTS "portal_deliverables_portal_id_created_at_idx" ON "portal_deliverables"("portal_id", "created_at" DESC);
CREATE INDEX IF NOT EXISTS "portal_deliverables_task_id_idx" ON "portal_deliverables"("task_id");
CREATE INDEX IF NOT EXISTS "portal_feedback_portal_id_idx" ON "portal_feedback"("portal_id");
CREATE INDEX IF NOT EXISTS "portal_feedback_deliverable_id_created_at_idx" ON "portal_feedback"("deliverable_id", "created_at" DESC);
CREATE INDEX IF NOT EXISTS "portal_messages_portal_id_created_at_idx" ON "portal_messages"("portal_id", "created_at" DESC);
CREATE INDEX IF NOT EXISTS "portal_milestones_portal_id_position_idx" ON "portal_milestones"("portal_id", "position");
CREATE INDEX IF NOT EXISTS "portal_payment_submissions_portal_id_submitted_at_idx" ON "portal_payment_submissions"("portal_id", "submitted_at" DESC);
CREATE INDEX IF NOT EXISTS "portal_payment_submissions_retainer_payment_id_idx" ON "portal_payment_submissions"("retainer_payment_id");
CREATE INDEX IF NOT EXISTS "portal_activity_portal_id_created_at_idx" ON "portal_activity"("portal_id", "created_at" DESC);
CREATE INDEX IF NOT EXISTS "portal_activity_created_at_idx" ON "portal_activity"("created_at" DESC);

-- No policies, as in auth-settings.sql: clients reach these tables only through
-- the app's API, which checks their portal token first. RetainerPayment is an
-- older table that auth-settings.sql leaves out.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'RetainerPayment',
    'portal_tokens',
    'payment_info',
    'portal_task_requests',
    'portal_files',
    'portal_push_devices',
    'portal_deliverables',
    'portal_feedback',
    'portal_messages',
    'portal_milestones',
    'portal_payment_submissions',
    'portal_activity',
    'portal_rate_limits'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', t);
  END LOOP;
END $$;

-- Private bucket. Browsers upload to one-time signed URLs, so the size and type
-- limits have to be enforced here as well as in lib/portal-files.ts.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'portal-attachments', 'portal-attachments', false, 10485760,
  ARRAY[
    'image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'application/zip',
    'audio/webm', 'audio/mp4', 'audio/ogg',
    'application/msword', 'application/vnd.ms-excel', 'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

COMMIT;
