import type { ApprovalState, Expense, Prisma } from "@prisma/client";

import prisma from "../db.js";
import type { AuthContext } from "../auth.types.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import { AppError } from "../errors/app-error.js";
import { ERROR_CODE } from "../errors/error-codes.js";
import { assertAmountFitsCurrency } from "./money.js";
import type { CreateExpenseBody, UpdateExpenseBody } from "../schemas/expense.schema.js";

/** Create a new draft expense for the authenticated user. */
export async function createExpense(data: CreateExpenseBody, auth: AuthContext): Promise<Expense> {
  assertAmountFitsCurrency(data.amount, data.currency);

  return prisma.expense.create({
    data: {
      amount: data.amount,
      currency: data.currency,
      category: data.category,
      userId: auth.userId,
      companyId: auth.companyId,
      createdBy: auth.userId,
      updatedBy: auth.userId,
    },
  });
}

/** Edit an expense. Only the creator can, and only while it is a draft. */
export async function updateExpense(
  id: string,
  data: UpdateExpenseBody,
  auth: AuthContext
): Promise<Expense> {
  if (data.amount !== undefined || data.currency !== undefined) {
    const current = await prisma.expense.findFirst({
      where: { id, companyId: auth.companyId, userId: auth.userId, deletedAt: null },
      select: { amount: true, currency: true },
    });
    if (current) {
      assertAmountFitsCurrency(
        data.amount ?? current.amount.toNumber(),
        data.currency ?? current.currency
      );
    }
  }

  await changeOwnExpense(prisma, id, "DRAFT", { ...data, updatedBy: auth.userId }, auth);
  return prisma.expense.findUniqueOrThrow({ where: { id } });
}

/** Soft-delete an expense. Only the creator can, and only while it is a draft. */
export async function deleteExpense(id: string, auth: AuthContext): Promise<void> {
  await changeOwnExpense(prisma, id, "DRAFT", { deletedAt: new Date(), deletedBy: auth.userId }, auth);
}

/**
 * Applies `data` only if the expense is the user's own and still in state
 * `from`. The state check is part of the UPDATE, so it cannot race with a
 * concurrent submit or approval.
 */
export async function changeOwnExpense(
  db: Prisma.TransactionClient,
  id: string,
  from: Extract<ApprovalState, "DRAFT" | "IN_REVIEW">,
  data: Prisma.ExpenseUncheckedUpdateManyInput,
  auth: AuthContext
): Promise<void> {
  const ownExpense = { id, companyId: auth.companyId, userId: auth.userId, deletedAt: null };

  const result = await db.expense.updateMany({
    where: { ...ownExpense, approvalState: from },
    data,
  });
  if (result.count > 0) return;

  const exists = await db.expense.findFirst({ where: ownExpense, select: { id: true } });
  if (exists) {
    throw new AppError(
      from === "DRAFT" ? "This expense has already been submitted" : "This expense is not in review",
      HTTP_STATUS.CONFLICT,
      ERROR_CODE.RESOURCE_CONFLICT
    );
  }
  throw new AppError("Expense not found", HTTP_STATUS.NOT_FOUND, ERROR_CODE.RESOURCE_NOT_FOUND);
}
