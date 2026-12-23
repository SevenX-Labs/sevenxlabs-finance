-- SevenX Finance: auth, settings & security tables + Row Level Security.
--
-- Apply with:
--   npx prisma db execute --file prisma/sql/auth-settings.sql
--
-- Safe to re-run. Creates new tables only; no existing row is touched.
-- Table definitions mirror prisma/schema.prisma, so `prisma db push` afterwards
-- is a no-op.

BEGIN;

-- CreateTable
CREATE TABLE IF NOT EXISTS "profiles" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "agency_name" TEXT NOT NULL DEFAULT 'SevenX Labs',
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "fy_start_month" INTEGER NOT NULL DEFAULT 4,
    "theme" TEXT NOT NULL DEFAULT 'system',
    "accent_color" TEXT NOT NULL DEFAULT 'emerald',
    "compact_mode" BOOLEAN NOT NULL DEFAULT false,
    "auto_lock_minutes" INTEGER NOT NULL DEFAULT 15,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "notification_preferences" (
    "user_id" UUID NOT NULL,
    "overdue_invoices" BOOLEAN NOT NULL DEFAULT true,
    "tasks_past_due" BOOLEAN NOT NULL DEFAULT true,
    "low_cash_runway" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "user_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "device_name" TEXT NOT NULL DEFAULT '',
    "ip_address" TEXT NOT NULL DEFAULT '',
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_active_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "locked_at" TIMESTAMPTZ(3),
    "revoked_at" TIMESTAMPTZ(3),

    CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "totp_backup_codes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "code_hash" TEXT NOT NULL,
    "used_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "totp_backup_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "audit_log" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "details" JSONB NOT NULL DEFAULT '{}',
    "ip_address" TEXT NOT NULL DEFAULT '',
    "device_info" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "user_sessions_user_id_idx" ON "user_sessions"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "totp_backup_codes_user_id_code_hash_key" ON "totp_backup_codes"("user_id", "code_hash");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "audit_log_user_id_created_at_idx" ON "audit_log"("user_id", "created_at" DESC);


-- Row Level Security
--
-- The browser holds the Supabase anon key, and that key can reach every table
-- in "public" through Supabase's Data API unless RLS is on. The app itself only
-- reads and writes through its own API routes (Prisma, as the table owner,
-- which bypasses RLS), so every table is locked with RLS and NO policies:
-- anon and authenticated get nothing. In particular users cannot forge or
-- delete their own audit_log rows.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'Invoice', 'Expense', 'Collection', 'WorkspaceTask', 'WorkspaceNote',
    'WorkspaceLink', 'WorkspaceSecret',
    'profiles', 'notification_preferences', 'user_sessions',
    'totp_backup_codes', 'audit_log'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', t);
  END LOOP;
END $$;

COMMIT;
