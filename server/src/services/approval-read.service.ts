import prisma from "../db.js";
import type { AuthContext } from "../auth.types.js";
import { expenseSummaryInclude, type ExpenseSummary } from "./expense-read.service.js";

/**
 * Expenses the current user can approve or reject right now, oldest first.
 * Must stay in line with the checks in `actOnExpenseApproval`.
 */
export async function getPendingApprovals(auth: AuthContext): Promise<ExpenseSummary[]> {
  if (auth.role === "EMPLOYEE") {
    return [];
  }

  const pendingSteps = await prisma.approvalStep.findMany({
    where: {
      approverRole: auth.role,
      status: "PENDING",
      expense: {
        companyId: auth.companyId,
        deletedAt: null,
        approvalState: "IN_REVIEW",
        userId: { not: auth.userId }, // no self-approval
      },
    },
    include: { expense: { include: expenseSummaryInclude } },
    orderBy: { createdAt: "asc" },
  });

  // Later steps are also PENDING while an earlier one is active.
  return pendingSteps
    .filter((step) => step.expense.activeStepOrder === step.stepOrder)
    .map((step) => step.expense);
}
