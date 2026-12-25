import type { Request, Response } from "express";
import { asyncHandler } from "../middlewares/async-handler.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import * as approvalService from "../services/approval.service.js";
import * as approvalReadService from "../services/approval-read.service.js";
import { getExpenseDetail } from "../services/expense-read.service.js";
import type { ActOnApprovalBody } from "../schemas/approval.schema.js";

/**
 * GET /approvals/pending
 * List all pending approvals for the current user (based on their role).
 */
export const getPendingApprovals = asyncHandler(
    async (req: Request, res: Response) => {
        const expenses = await approvalReadService.getPendingApprovals(req.auth);
        res.status(HTTP_STATUS.OK).json(expenses);
    }
);

/**
 * GET /approvals/history/:expenseId
 * Get an expense with its approval history. Same response as GET /expenses/:id.
 */
export const getApprovalHistory = asyncHandler(
    async (req: Request, res: Response) => {
        const { expenseId } = req.params;
        const expense = await getExpenseDetail(expenseId as string, req.auth);
        res.status(HTTP_STATUS.OK).json(expense);
    }
);

/**
 * POST /approvals/:expenseId/act
 * Approve or Reject an expense.
 */
export const actOnApproval = asyncHandler(
    async (req: Request, res: Response) => {
        const { expenseId } = req.params;
        const { action, comment } = req.body as ActOnApprovalBody;

        const updatedExpense = await approvalService.actOnExpenseApproval(
            expenseId as string,
            action,
            comment,
            req.auth
        );

        res.status(HTTP_STATUS.OK).json(updatedExpense);
    }
);
