-- SevenX Finance: trusted devices and the admin device.
--
-- Run after auth-settings.sql and BEFORE deploying the code that uses it:
--   npx prisma db execute --file prisma/sql/admin-devices.sql
--
-- Safe to re-run. Only adds a table and a nullable column; no row is changed.

BEGIN;

CREATE TABLE IF NOT EXISTS "trusted_devices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "device_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "user_email" TEXT NOT NULL,
    "device_name" TEXT NOT NULL DEFAULT '',
    "ip_address" TEXT NOT NULL DEFAULT '',
    -- true or NULL, never false: the unique index then allows a single admin.
    -- (A partial index would do too, but `prisma db push` could drop it.)
    "is_admin" BOOLEAN,
    "remember_until" TIMESTAMPTZ(3),
    "last_active_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trusted_devices_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "trusted_devices_is_admin_check" CHECK ("is_admin")
);

CREATE UNIQUE INDEX IF NOT EXISTS "trusted_devices_device_id_key" ON "trusted_devices"("device_id");
CREATE UNIQUE INDEX IF NOT EXISTS "trusted_devices_is_admin_key" ON "trusted_devices"("is_admin");

ALTER TABLE "user_sessions" ADD COLUMN IF NOT EXISTS "device_id" UUID;
CREATE INDEX IF NOT EXISTS "user_sessions_device_id_idx" ON "user_sessions"("device_id");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_sessions_device_id_fkey') THEN
    ALTER TABLE "user_sessions" ADD CONSTRAINT "user_sessions_device_id_fkey"
      FOREIGN KEY ("device_id") REFERENCES "trusted_devices"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- No policies, as in auth-settings.sql: only the app's API may touch this.
-- A policy letting users edit their own row would let them set is_admin.
ALTER TABLE "trusted_devices" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "trusted_devices" FROM anon, authenticated;

COMMIT;
