import type { Prisma } from "@prisma/client";

import prisma from "../db.js";
import type { AuthContext } from "../auth.types.js";
import { expenseSummaryInclude, type ExpenseSummary } from "./expense-read.service.js";

/** Expenses this user can decide on now. Must stay in line with `getActionBlocker`. */
export function awaitingDecisionBy(auth: AuthContext): Prisma.ExpenseWhereInput {
  return {
    companyId: auth.companyId,
    deletedAt: null,
    currentApproverRole: auth.role,
    userId: { not: auth.userId },
    approvalSteps: {
      none: { deletedAt: null, actions: { some: { actorUserId: auth.userId } } },
    },
  };
}

/** Expenses the current user can approve or reject right now, oldest first. */
export async function getPendingApprovals(auth: AuthContext): Promise<ExpenseSummary[]> {
  return prisma.expense.findMany({
    where: awaitingDecisionBy(auth),
    include: expenseSummaryInclude,
    orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
  });
}
