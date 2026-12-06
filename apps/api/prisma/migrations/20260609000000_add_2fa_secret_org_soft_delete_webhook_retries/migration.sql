-- Columns added to schema.prisma in "feat: implementing sdk backend
-- re-infastructure" without a migration. IF NOT EXISTS keeps this safe on
-- databases where they were already applied with `prisma db push`.

-- AlterTable
ALTER TABLE "end_users" ADD COLUMN IF NOT EXISTS "two_factor_secret" TEXT;

-- AlterTable
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "webhook_attempts" ADD COLUMN IF NOT EXISTS "last_error" TEXT,
ADD COLUMN IF NOT EXISTS "max_retries" INTEGER NOT NULL DEFAULT 5,
ADD COLUMN IF NOT EXISTS "next_retry_at" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "retry_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'PENDING';
