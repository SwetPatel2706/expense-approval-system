-- DropIndex
DROP INDEX IF EXISTS "ApprovalStep_expenseId_idx";

-- DropIndex
DROP INDEX IF EXISTS "Expense_companyId_id_idx";

-- DropIndex
DROP INDEX IF EXISTS "Expense_companyId_userId_idx";

-- CreateTable
CREATE TABLE "UserInvite" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "companyId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "invitedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserInvite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserInvite_tokenHash_key" ON "UserInvite"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "UserInvite_companyId_email_key" ON "UserInvite"("companyId", "email");

-- CreateIndex
CREATE INDEX "ApprovalStep_approverRole_status_idx" ON "ApprovalStep"("approverRole", "status");

-- CreateIndex
CREATE INDEX "Expense_companyId_userId_createdAt_idx" ON "Expense"("companyId", "userId", "createdAt");

-- CreateIndex
CREATE INDEX "Expense_companyId_createdAt_idx" ON "Expense"("companyId", "createdAt");

-- CreateIndex
CREATE INDEX "User_companyId_idx" ON "User"("companyId");

-- AddForeignKey
ALTER TABLE "UserInvite" ADD CONSTRAINT "UserInvite_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

