import type { ApprovalAction, ApprovalStep, Expense, Prisma } from "@prisma/client";
import prisma from "../db.js";
import { AppError } from "../errors/app-error.js";
import { ERROR_CODE } from "../errors/error-codes.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import type { AuthContext } from "../auth.types.js";
import type { ActOnApprovalBody } from "../schemas/approval.schema.js";
import { lockActiveAdmins, planApprovalSteps } from "./approval-staffing.service.js";
import { recordAudit } from "./audit.service.js";
import { changeOwnExpense } from "./expense.service.js";

// Invariant:
// - status reflects the final outcome (APPROVED / REJECTED)
// - approvalState reflects workflow progress
// - activeStepOrder and currentApproverRole are set only while IN_REVIEW

type ReviewableExpense = Expense & {
  approvalSteps: (ApprovalStep & { actions: Pick<ApprovalAction, "actorUserId">[] })[];
};

/**
 * Starts the approval flow for the user's own draft.
 * Moves the expense from DRAFT -> IN_REVIEW and creates its approval steps.
 */
export async function startApprovalFlow(expenseId: string, auth: AuthContext): Promise<Expense> {
  return prisma.$transaction(async (tx) => {
    await lockActiveAdmins(tx, auth.companyId, { shared: true });
    const { steps, first } = await planApprovalSteps(tx, auth);

    // Claiming the draft first means that of two concurrent submits, one gets a 409.
    await changeOwnExpense(
      tx,
      expenseId,
      "DRAFT",
      {
        approvalState: "IN_REVIEW",
        activeStepOrder: first.order,
        currentApproverRole: first.role,
        submittedAt: new Date(),
        updatedBy: auth.userId,
      },
      auth
    );

    const previous = await tx.approvalStep.aggregate({
      where: { expenseId },
      _max: { round: true },
    });
    await tx.approvalStep.createMany({
      data: steps.map((step) => ({
        expenseId,
        round: (previous._max.round ?? 0) + 1,
        stepOrder: step.order,
        approverRole: step.role,
        status: step.status,
        createdBy: auth.userId,
        updatedBy: auth.userId,
      })),
    });

    const expense = await tx.expense.findUniqueOrThrow({ where: { id: expenseId } });
    await recordAudit(tx, auth, {
      action: "expense.submitted",
      entityId: expenseId,
      data: {
        amount: expense.amount.toString(),
        currency: expense.currency,
        category: expense.category,
        skippedRoles: steps.filter((s) => s.status === "SKIPPED").map((s) => s.role),
      },
    });
    return expense;
  });
}

/**
 * Takes the user's own expense back out of review, so that it can be corrected
 * and resubmitted. Decisions made so far stay on record, but a new submission
 * needs every approval again.
 */
export async function withdrawExpense(expenseId: string, auth: AuthContext): Promise<Expense> {
  return prisma.$transaction(async (tx) => {
    await changeOwnExpense(
      tx,
      expenseId,
      "IN_REVIEW",
      {
        approvalState: "DRAFT",
        activeStepOrder: null,
        currentApproverRole: null,
        submittedAt: null,
        updatedBy: auth.userId,
      },
      auth
    );
    await tx.approvalStep.updateMany({
      where: { expenseId, deletedAt: null },
      data: { deletedAt: new Date(), deletedBy: auth.userId },
    });
    await recordAudit(tx, auth, { action: "expense.withdrawn", entityId: expenseId });
    return tx.expense.findUniqueOrThrow({ where: { id: expenseId } });
  });
}

/** Processes an approval action (APPROVE/REJECT) on the active step. */
export async function actOnExpenseApproval(
  expenseId: string,
  { stepId, action, comment }: ActOnApprovalBody,
  auth: AuthContext
): Promise<Expense> {
  return prisma.$transaction(async (tx) => {
    // The lock puts concurrent decisions, withdrawals and skips in sequence
    await tx.$queryRaw`
      SELECT "id" FROM "Expense"
      WHERE "id" = ${expenseId} AND "companyId" = ${auth.companyId} FOR NO KEY UPDATE`;
    const expense = await tx.expense.findFirst({
      where: { id: expenseId, companyId: auth.companyId, deletedAt: null },
      include: {
        approvalSteps: {
          where: { deletedAt: null },
          orderBy: { stepOrder: "asc" },
          include: { actions: { select: { actorUserId: true } } },
        },
      },
    });
    if (!expense) {
      throw new AppError("Expense not found", HTTP_STATUS.NOT_FOUND, ERROR_CODE.RESOURCE_NOT_FOUND);
    }

    const blocker = getActionBlocker(expense, auth);
    if (blocker) throw blocker;

    // The owner may have withdrawn, changed and resubmitted the expense while
    // the approver was still looking at the previous version.
    const activeStep = getActiveStep(expense)!;
    if (activeStep.id !== stepId) {
      throw new AppError(
        "This expense has changed since you opened it",
        HTTP_STATUS.CONFLICT,
        ERROR_CODE.RESOURCE_CONFLICT
      );
    }
    await tx.approvalStep.update({
      where: { id: activeStep.id },
      data: { status: action === "APPROVE" ? "APPROVED" : "REJECTED", updatedBy: auth.userId },
    });
    await tx.approvalAction.create({
      data: {
        stepId: activeStep.id,
        actorUserId: auth.userId,
        action,
        comment: comment || null,
        createdBy: auth.userId,
        updatedBy: auth.userId,
      },
    });

    await recordAudit(tx, auth, {
      action: action === "APPROVE" ? "expense.approved" : "expense.rejected",
      entityId: expenseId,
      data: { role: activeStep.approverRole, comment: comment || null },
    });

    return tx.expense.update({
      where: { id: expenseId },
      data: { ...getNextState(expense, activeStep, action), updatedBy: auth.userId },
    });
  });
}

/**
 * Why this user can't decide on the expense right now, or null if they can.
 * `getPendingApprovals` must stay in line with these rules.
 */
export function getActionBlocker(expense: ReviewableExpense, auth: AuthContext): AppError | null {
  const currentSteps = expense.approvalSteps.filter((s) => !s.deletedAt);

  if (expense.approvalState !== "IN_REVIEW") {
    return new AppError(
      "Expense is not in review",
      HTTP_STATUS.CONFLICT,
      ERROR_CODE.RESOURCE_CONFLICT
    );
  }

  const step = getActiveStep(expense);
  if (!step) {
    return new AppError(
      "Active approval step not found",
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      ERROR_CODE.INTERNAL_SERVER_ERROR
    );
  }

  if (expense.userId === auth.userId) {
    return new AppError(
      "You cannot approve or reject your own expense",
      HTTP_STATUS.FORBIDDEN,
      ERROR_CODE.AUTH_FORBIDDEN
    );
  }

  if (auth.role !== step.approverRole) {
    // A colleague with the same role got there first and the flow moved on
    const alreadyDecided = currentSteps.some(
      (s) => s.approverRole === auth.role && s.status !== "PENDING"
    );
    return alreadyDecided
      ? new AppError(
          "This step has already been actioned",
          HTTP_STATUS.CONFLICT,
          ERROR_CODE.RESOURCE_CONFLICT
        )
      : new AppError(
          `Only ${step.approverRole} can approve this step`,
          HTTP_STATUS.FORBIDDEN,
          ERROR_CODE.AUTH_FORBIDDEN
        );
  }

  // Someone promoted between two steps must not make both decisions
  const hasActed = currentSteps.some((s) =>
    s.actions.some((a) => a.actorUserId === auth.userId)
  );
  if (hasActed) {
    return new AppError(
      "You already approved an earlier step. Someone else has to make this decision.",
      HTTP_STATUS.FORBIDDEN,
      ERROR_CODE.AUTH_FORBIDDEN
    );
  }

  return null;
}

// --- Internal helpers ---

function getActiveStep(expense: ReviewableExpense) {
  return expense.approvalSteps.find(
    (s) => s.stepOrder === expense.activeStepOrder && s.status === "PENDING" && !s.deletedAt
  );
}

function getNextState(
  expense: ReviewableExpense,
  activeStep: ApprovalStep,
  action: "APPROVE" | "REJECT"
): Prisma.ExpenseUpdateInput {
  const nextStep =
    action === "APPROVE" &&
    expense.approvalSteps.find(
      (s) => s.stepOrder > activeStep.stepOrder && s.status === "PENDING" && !s.deletedAt
    );
  if (nextStep) {
    return { activeStepOrder: nextStep.stepOrder, currentApproverRole: nextStep.approverRole };
  }

  const outcome = action === "APPROVE" ? "APPROVED" : "REJECTED";
  return {
    approvalState: outcome,
    status: outcome,
    activeStepOrder: null,
    currentApproverRole: null,
  };
}
