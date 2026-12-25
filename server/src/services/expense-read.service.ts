import type { Prisma } from "@prisma/client";

import prisma from "../db.js";
import type { AuthContext } from "../auth.types.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import { AppError } from "../errors/app-error.js";
import { ERROR_CODE } from "../errors/error-codes.js";

const personSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
} satisfies Prisma.UserSelect;

export const expenseSummaryInclude = {
  user: { select: personSelect },
} satisfies Prisma.ExpenseInclude;

const expenseDetailInclude = {
  user: { select: personSelect },
  approvalSteps: {
    orderBy: [{ round: "asc" }, { stepOrder: "asc" }],
    include: {
      actions: {
        orderBy: { createdAt: "asc" },
        include: { actor: { select: personSelect } },
      },
    },
  },
} satisfies Prisma.ExpenseInclude;

export type ExpenseSummary = Prisma.ExpenseGetPayload<{ include: typeof expenseSummaryInclude }>;
export type ExpenseDetail = Prisma.ExpenseGetPayload<{ include: typeof expenseDetailInclude }>;

/**
 * Which expenses a user may open. This is the single source of truth for
 * read access.
 *
 * - Everyone: their own expenses, including drafts
 * - MANAGER: also expenses that have a manager approval step
 * - ADMIN: also every submitted expense in the company
 *
 * Drafts are only ever visible to their creator.
 */
function visibleExpenses(auth: AuthContext): Prisma.ExpenseWhereInput {
  const visibleBecause: Prisma.ExpenseWhereInput[] = [{ userId: auth.userId }];

  if (auth.role === "MANAGER") {
    visibleBecause.push({
      approvalState: { not: "DRAFT" }, // withdrawn drafts keep their old steps
      approvalSteps: { some: { approverRole: "MANAGER" } },
    });
  }
  if (auth.role === "ADMIN") {
    visibleBecause.push({ approvalState: { not: "DRAFT" } });
  }

  return { companyId: auth.companyId, deletedAt: null, OR: visibleBecause };
}

/**
 * Expenses for the list page: the whole company for admins, own expenses for
 * everyone else. Managers find the ones to review under pending approvals.
 */
export async function listExpenses(auth: AuthContext): Promise<ExpenseSummary[]> {
  return prisma.expense.findMany({
    where: {
      ...visibleExpenses(auth),
      ...(auth.role !== "ADMIN" && { userId: auth.userId }),
    },
    include: expenseSummaryInclude,
    orderBy: { createdAt: "desc" },
  });
}

/** One expense with its full approval history. Throws 404 if it is not visible. */
export async function getExpenseDetail(id: string, auth: AuthContext): Promise<ExpenseDetail> {
  const expense = await prisma.expense.findFirst({
    where: { id, ...visibleExpenses(auth) },
    include: expenseDetailInclude,
  });

  if (!expense) {
    throw new AppError("Expense not found", HTTP_STATUS.NOT_FOUND, ERROR_CODE.RESOURCE_NOT_FOUND);
  }

  return expense;
}
