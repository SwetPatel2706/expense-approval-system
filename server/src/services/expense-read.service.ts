import type { ApprovalState, Prisma } from "@prisma/client";

import prisma from "../db.js";
import type { AuthContext } from "../auth.types.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import { AppError } from "../errors/app-error.js";
import { ERROR_CODE } from "../errors/error-codes.js";
import type { ListExpensesQuery } from "../schemas/list.schema.js";
import { getActionBlocker } from "./approval.service.js";
import { awaitingDecisionBy } from "./approval-read.service.js";
import { decodeCursor, toPage, type Page } from "./pagination.js";

export const personSelect = {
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

/** The list and summary show admins the whole company, and everyone else their own expenses. */
function listedExpenses(auth: AuthContext): Prisma.ExpenseWhereInput {
  return auth.role === "ADMIN"
    ? visibleExpenses(auth)
    : { companyId: auth.companyId, userId: auth.userId, deletedAt: null };
}

/** Expenses for the list page, newest first. */
export async function listExpenses(
  { limit, cursor, state }: ListExpensesQuery,
  auth: AuthContext
): Promise<Page<ExpenseSummary>> {
  const after = cursor ? decodeCursor(cursor) : null;

  const rows = await prisma.expense.findMany({
    where: {
      AND: [
        listedExpenses(auth),
        state ? { approvalState: state } : {},
        after
          ? {
              OR: [
                { createdAt: { lt: after.date } },
                { createdAt: after.date, id: { lt: after.id } },
              ],
            }
          : {},
      ],
    },
    include: expenseSummaryInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
  });

  return toPage(rows, limit, (row) => row.createdAt);
}

/** Totals for the dashboard, covering the same expenses as the list. */
export async function getExpenseSummary(auth: AuthContext) {
  const [groups, awaitingMyDecision] = await Promise.all([
    prisma.expense.groupBy({
      by: ["approvalState", "currency"],
      where: listedExpenses(auth),
      _count: true,
      _sum: { amount: true },
    }),
    prisma.expense.count({ where: awaitingDecisionBy(auth) }),
  ]);

  const counts: Record<ApprovalState, number> = { DRAFT: 0, IN_REVIEW: 0, APPROVED: 0, REJECTED: 0 };
  const submitted = new Map<string, Prisma.Decimal>();
  for (const { approvalState, currency, _count, _sum } of groups) {
    counts[approvalState] += _count;
    if (approvalState !== "DRAFT" && _sum.amount) {
      submitted.set(currency, _sum.amount.plus(submitted.get(currency) ?? 0));
    }
  }

  return {
    counts,
    /** One total per currency: the app has no exchange rates to combine them. */
    submittedTotals: [...submitted]
      .sort(([, a], [, b]) => b.comparedTo(a))
      .map(([currency, amount]) => ({ currency, amount })),
    awaitingMyDecision,
  };
}

/** One expense with its full approval history. Throws 404 if it is not visible. */
export async function getExpenseDetail(id: string, auth: AuthContext) {
  const expense = await prisma.expense.findFirst({
    where: { id, ...visibleExpenses(auth) },
    include: expenseDetailInclude,
  });

  if (!expense) {
    throw new AppError("Expense not found", HTTP_STATUS.NOT_FOUND, ERROR_CODE.RESOURCE_NOT_FOUND);
  }

  const isOwn = expense.userId === auth.userId;
  return {
    ...expense,
    /** What this user may do now, so that clients don't have to repeat the rules. */
    permissions: {
      canEdit: isOwn && expense.approvalState === "DRAFT",
      canWithdraw: isOwn && expense.approvalState === "IN_REVIEW",
      canDecide: getActionBlocker(expense, auth) === null,
    },
  };
}
