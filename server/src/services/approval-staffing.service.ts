// Keeps expenses from waiting on a step that nobody in the company can approve.

import type { Prisma } from "@prisma/client";

import type { AuthContext } from "../auth.types.js";
import { getApprovalSteps } from "../config/approval-flow.config.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import { AppError } from "../errors/app-error.js";
import { ERROR_CODE } from "../errors/error-codes.js";
import { recordAudit } from "./audit.service.js";

/**
 * Locks the company's active admins and returns their ids.
 *
 * Every change to who works at a company takes this lock, as does every
 * submission (`shared`). So two admins cannot demote each other at the same
 * moment, and an expense cannot be submitted to a manager who is just leaving.
 */
export async function lockActiveAdmins(
  tx: Prisma.TransactionClient,
  companyId: string,
  { shared }: { shared: boolean }
): Promise<string[]> {
  const rows = shared
    ? await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "User"
        WHERE "companyId" = ${companyId} AND "role" = 'ADMIN' AND "deletedAt" IS NULL
        ORDER BY "id" FOR SHARE`
    : await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "User"
        WHERE "companyId" = ${companyId} AND "role" = 'ADMIN' AND "deletedAt" IS NULL
        ORDER BY "id" FOR NO KEY UPDATE`;
  return rows.map((row) => row.id);
}

/** The steps for a new submission. Steps without an eligible approver are marked as skipped. */
export async function planApprovalSteps(tx: Prisma.TransactionClient, auth: AuthContext) {
  const planned = getApprovalSteps(auth.role);
  const staffed = await tx.user.groupBy({
    by: ["role"],
    where: { companyId: auth.companyId, deletedAt: null, id: { not: auth.userId } },
  });
  const staffedRoles = new Set(staffed.map(({ role }) => role));

  const steps = planned.map((step) => ({
    ...step,
    status: staffedRoles.has(step.role) ? ("PENDING" as const) : ("SKIPPED" as const),
  }));
  const first = steps.find((step) => step.status === "PENDING");

  if (!first) {
    throw new AppError(
      "Nobody else in your company can approve this expense yet",
      HTTP_STATUS.CONFLICT,
      ERROR_CODE.RESOURCE_CONFLICT
    );
  }

  return { steps, first };
}

/**
 * After a manager leaves or changes role, moves expenses that no remaining
 * manager can approve on to the admin step.
 */
export async function skipUnstaffedManagerSteps(
  tx: Prisma.TransactionClient,
  auth: AuthContext
): Promise<void> {
  const managers = await tx.user.findMany({
    where: { companyId: auth.companyId, role: "MANAGER", deletedAt: null },
    select: { id: true },
    take: 2,
  });
  if (managers.length > 1) return;

  // A sole manager still can't approve an expense of their own
  const soleManagerId = managers[0]?.id ?? null;
  const stuck = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "Expense"
    WHERE "companyId" = ${auth.companyId}
      AND "approvalState" = 'IN_REVIEW'
      AND "currentApproverRole" = 'MANAGER'
      AND (${soleManagerId}::text IS NULL OR "userId" = ${soleManagerId}::text)
    ORDER BY "id" FOR NO KEY UPDATE`;
  if (stuck.length === 0) return;

  const ids = stuck.map((row) => row.id);
  const now = new Date();
  await tx.$executeRaw`
    UPDATE "ApprovalStep"
    SET "status" = 'SKIPPED', "updatedAt" = ${now}, "updatedBy" = ${auth.userId}
    WHERE "expenseId" = ANY(${ids}) AND "deletedAt" IS NULL
      AND "approverRole" = 'MANAGER' AND "status" = 'PENDING'`;
  // Every chain ends with an admin step
  await tx.$executeRaw`
    UPDATE "Expense" e
    SET "activeStepOrder" = s."stepOrder", "currentApproverRole" = s."approverRole",
        "updatedAt" = ${now}, "updatedBy" = ${auth.userId}
    FROM "ApprovalStep" s
    WHERE s."expenseId" = e."id" AND s."deletedAt" IS NULL
      AND s."approverRole" = 'ADMIN' AND e."id" = ANY(${ids})`;
  await recordAudit(
    tx,
    auth,
    ...ids.map((entityId) => ({ action: "expense.manager_step_skipped" as const, entityId }))
  );
}
