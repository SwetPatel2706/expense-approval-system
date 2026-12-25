import { Expense, ApprovalStep, Prisma } from "@prisma/client";
import prisma from "../db.js";
import { AppError } from "../errors/app-error.js";
import { ERROR_CODE } from "../errors/error-codes.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import { AuthContext } from "../auth.types.js";
import { getApprovalSteps } from "../config/approval-flow.config.js";
import { changeOwnDraft } from "./expense.service.js";

/**
 * Starts the approval flow for the user's own draft.
 * Moves the expense from DRAFT -> IN_REVIEW and creates its approval steps.
 */
export async function startApprovalFlow(
  expenseId: string,
  auth: AuthContext
): Promise<Expense> {
  return prisma.$transaction(async (tx) => {
    const steps = getApprovalSteps(auth.role);

    // Claiming the draft first means that of two concurrent submits, one gets a 409.
    await changeOwnDraft(
      tx,
      expenseId,
      {
        approvalState: "IN_REVIEW",
        activeStepOrder: steps[0].order,
        updatedBy: auth.userId,
      },
      auth
    );

    await tx.approvalStep.createMany({
      data: steps.map((step) => ({
        expenseId,
        stepOrder: step.order,
        approverRole: step.role,
        createdBy: auth.userId,
        updatedBy: auth.userId,
      })),
    });

    return tx.expense.findUniqueOrThrow({ where: { id: expenseId } });
  });
}

/**
 * Process an approval action (APPROVE/REJECT) on the active step.
 */
export async function actOnExpenseApproval(
  expenseId: string,
  action: "APPROVE" | "REJECT",
  comment: string | undefined,
  auth: AuthContext
): Promise<Expense> {
  return prisma.$transaction(async (tx) => {
    // 1. Fetch & Guard
    const expense = await getExpenseWithStepsOrThrow(tx, expenseId, auth.companyId);

    validateExpenseState(expense);

    const activeStep = getActiveStepOrThrow(expense);
    validateActorIsApprover(expense, activeStep, auth);

    // 2. Update Step Status - Atomic Check
    const newStepStatus = action === "APPROVE" ? "APPROVED" : "REJECTED";
    const updateResult = await tx.approvalStep.updateMany({
      where: {
        id: activeStep.id,
        status: "PENDING"
      },
      data: { status: newStepStatus, updatedBy: auth.userId },
    });

    if (updateResult.count === 0) {
      throw new AppError(
        "Step already processed or invalid",
        HTTP_STATUS.CONFLICT,
        ERROR_CODE.RESOURCE_CONFLICT
      );
    }

    // 3. Record Action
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

    // 4. Update Expense State
    if (action === "REJECT") {
      return await transitionToRejected(tx, expenseId, auth.userId);
    } else {
      const nextStep = expense.approvalSteps.find(s => s.stepOrder === activeStep.stepOrder + 1);
      if (nextStep) {
        return await transitionToNextStep(tx, expenseId, nextStep.stepOrder, auth.userId);
      } else {
        return await transitionToApproved(tx, expenseId, auth.userId);
      }
    }
  });
}

// --- Internal Helpers ---

async function getExpenseWithStepsOrThrow(
  tx: Prisma.TransactionClient,
  expenseId: string,
  companyId: string
) {
  const expense = await tx.expense.findFirst({
    where: { id: expenseId, companyId, deletedAt: null },
    include: { approvalSteps: { orderBy: { stepOrder: "asc" } } },
  });

  if (!expense) {
    throw new AppError(
      "Expense not found",
      HTTP_STATUS.NOT_FOUND,
      ERROR_CODE.RESOURCE_NOT_FOUND
    );
  }
  return expense;
}

function validateExpenseState(expense: Expense) {
  if (expense.approvalState !== "IN_REVIEW") {
    throw new AppError(
      "Expense is not in review",
      HTTP_STATUS.CONFLICT,
      ERROR_CODE.RESOURCE_CONFLICT
    );
  }
  if (expense.activeStepOrder === null) {
    throw new AppError(
      "Corrupted state: No active step order",
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      ERROR_CODE.INTERNAL_SERVER_ERROR
    );
  }
}

function getActiveStepOrThrow(expense: Expense & { approvalSteps: ApprovalStep[] }) {
  const step = expense.approvalSteps.find((s) => s.stepOrder === expense.activeStepOrder);
  if (!step) {
    throw new AppError(
      "Active approval step not found",
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      ERROR_CODE.INTERNAL_SERVER_ERROR
    );
  }
  if (step.status !== "PENDING") {
    throw new AppError(
      "Current step is not pending",
      HTTP_STATUS.CONFLICT,
      ERROR_CODE.RESOURCE_CONFLICT
    );
  }
  return step;
}

function validateActorIsApprover(
  expense: Expense & { approvalSteps: ApprovalStep[] },
  step: ApprovalStep,
  auth: AuthContext
) {
  if (expense.userId === auth.userId) {
    throw new AppError(
      "You cannot approve or reject your own expense",
      HTTP_STATUS.FORBIDDEN,
      ERROR_CODE.AUTH_FORBIDDEN
    );
  }
  if (auth.role !== step.approverRole) {
    // A colleague with the same role got there first and the flow moved on
    const alreadyDecided = expense.approvalSteps.some(
      (s) => s.approverRole === auth.role && s.status !== "PENDING"
    );
    if (alreadyDecided) {
      throw new AppError(
        "This step has already been actioned",
        HTTP_STATUS.CONFLICT,
        ERROR_CODE.RESOURCE_CONFLICT
      );
    }

    throw new AppError(
      `Only ${step.approverRole} can approve this step`,
      HTTP_STATUS.FORBIDDEN,
      ERROR_CODE.AUTH_FORBIDDEN
    );
  }
}

async function transitionToRejected(
  tx: Prisma.TransactionClient,
  expenseId: string,
  actorId: string
) {
  return await tx.expense.update({
    where: { id: expenseId },
    data: {
      updatedBy: actorId,
      approvalState: "REJECTED",
      status: "REJECTED",
      activeStepOrder: null,
    },
  });
}

async function transitionToNextStep(
  tx: Prisma.TransactionClient,
  expenseId: string,
  nextStepOrder: number,
  actorId: string
) {
  return await tx.expense.update({
    where: { id: expenseId },
    data: {
      updatedBy: actorId,
      activeStepOrder: nextStepOrder,
      // Status remains PENDING
    },
  });
}

async function transitionToApproved(
  tx: Prisma.TransactionClient,
  expenseId: string,
  actorId: string
) {
  return await tx.expense.update({
    where: { id: expenseId },
    data: {
      updatedBy: actorId,
      approvalState: "APPROVED",
      status: "APPROVED",
      activeStepOrder: null,
    },
  });
}

// Invariant:
// - status reflects final outcome (APPROVED / REJECTED)
// - approvalState reflects workflow progress
