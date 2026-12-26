-- AlterTable
ALTER TABLE "ApprovalStep" ADD COLUMN     "round" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Expense" ADD COLUMN     "currentApproverRole" "Role",
ADD COLUMN     "submittedAt" TIMESTAMP(3);

-- DropIndex
DROP INDEX "ApprovalStep_approverRole_status_idx";

-- DropIndex
DROP INDEX "ApprovalStep_expenseId_stepOrder_key";

-- CreateIndex
CREATE UNIQUE INDEX "ApprovalStep_expenseId_round_stepOrder_key" ON "ApprovalStep"("expenseId", "round", "stepOrder");

-- CreateIndex
CREATE INDEX "Expense_companyId_currentApproverRole_submittedAt_idx" ON "Expense"("companyId", "currentApproverRole", "submittedAt");

-- Backfill: steps are created at the moment an expense is submitted
UPDATE "Expense" e
SET "submittedAt" = s."firstStepAt"
FROM (
  SELECT "expenseId", MIN("createdAt") AS "firstStepAt" FROM "ApprovalStep" GROUP BY "expenseId"
) s
WHERE s."expenseId" = e."id" AND e."approvalState" <> 'DRAFT';

-- Release expenses that wait for a manager in a company where nobody but the
-- submitter could act as one. The next step, an admin's, becomes active.
UPDATE "ApprovalStep" s
SET "status" = 'SKIPPED', "updatedAt" = CURRENT_TIMESTAMP
FROM "Expense" e
WHERE e."id" = s."expenseId"
  AND e."approvalState" = 'IN_REVIEW'
  AND e."activeStepOrder" = s."stepOrder"
  AND s."approverRole" = 'MANAGER'
  AND s."status" = 'PENDING'
  AND NOT EXISTS (
    SELECT 1 FROM "User" u
    WHERE u."companyId" = e."companyId" AND u."role" = 'MANAGER'
      AND u."deletedAt" IS NULL AND u."id" <> e."userId"
  );

UPDATE "Expense" e
SET "activeStepOrder" = s."stepOrder", "currentApproverRole" = s."approverRole"
FROM (
  SELECT DISTINCT ON ("expenseId") "expenseId", "stepOrder", "approverRole"
  FROM "ApprovalStep" WHERE "status" = 'PENDING'
  ORDER BY "expenseId", "stepOrder"
) s
WHERE s."expenseId" = e."id" AND e."approvalState" = 'IN_REVIEW';
