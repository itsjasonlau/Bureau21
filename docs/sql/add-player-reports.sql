-- Adds the PlayerReport table behind the in-game Report button and /admin/reports.
-- Run by hand against production, BEFORE deploying the code that uses it.
-- Additive only: it touches no existing table. Safe to run again: every statement
-- skips what already exists. Must match model PlayerReport in prisma/schema.prisma
-- (a test checks this).
-- There are no foreign keys on purpose, so a report survives the deletion of the
-- accounts and the content it is about.

BEGIN;

CREATE TABLE IF NOT EXISTS "PlayerReport" (
    "id" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "reporterName" TEXT NOT NULL,
    "reportedUserId" TEXT NOT NULL,
    "reportedName" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "snapshot" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "dedupeKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "resolvedById" TEXT,

    CONSTRAINT "PlayerReport_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PlayerReport_dedupeKey_key" ON "PlayerReport"("dedupeKey");

CREATE INDEX IF NOT EXISTS "PlayerReport_status_createdAt_idx" ON "PlayerReport"("status", "createdAt");

COMMIT;

-- Check: should return one row with 0 the first time.
SELECT COUNT(*) AS reports FROM "PlayerReport";
