import type { Prisma } from "@prisma/client";

import prisma from "../db.js";
import type { AuthContext } from "../auth.types.js";
import type { ListPendingQuery } from "../schemas/list.schema.js";
import { expenseSummaryInclude, type ExpenseSummary } from "./expense-read.service.js";
import { decodeCursor, toPage, type Page } from "./pagination.js";

/** Expenses this user can decide on now. Must stay in line with `getActionBlocker`. */
export function awaitingDecisionBy(auth: AuthContext): Prisma.ExpenseWhereInput {
  return {
    companyId: auth.companyId,
    deletedAt: null,
    approvalState: "IN_REVIEW",
    currentApproverRole: auth.role,
    userId: { not: auth.userId },
    approvalSteps: {
      none: { deletedAt: null, actions: { some: { actorUserId: auth.userId } } },
    },
  };
}

/** Expenses the current user can approve or reject right now, oldest first. */
export async function getPendingApprovals(
  { limit, cursor, q }: ListPendingQuery,
  auth: AuthContext
): Promise<Page<ExpenseSummary>> {
  const after = cursor ? decodeCursor(cursor) : null;

  const rows = await prisma.expense.findMany({
    where: {
      AND: [
        awaitingDecisionBy(auth),
        q ? matching(q) : {},
        after
          ? {
              OR: [
                { submittedAt: { gt: after.date } },
                { submittedAt: after.date, id: { gt: after.id } },
              ],
            }
          : {},
      ],
    },
    include: expenseSummaryInclude,
    orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
    take: limit + 1,
  });

  return toPage(rows, limit, (row) => row.submittedAt ?? row.createdAt);
}

/** Every word has to match something, so "emma travel" finds Emma's travel expenses. */
function matching(q: string): Prisma.ExpenseWhereInput {
  return {
    AND: q.split(/\s+/).map((word) => {
      const text = { contains: word, mode: "insensitive" as const };
      const amount = word.replace(/[^\d.]/g, "");
      return {
        OR: [
          { category: text },
          { user: { OR: [{ firstName: text }, { lastName: text }, { email: text }] } },
          ...(/^\d{1,12}(\.\d{1,3})?$/.test(amount) ? [{ amount: { equals: amount } }] : []),
        ],
      };
    }),
  };
}
