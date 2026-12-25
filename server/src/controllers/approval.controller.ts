import type { Request, Response } from "express";
import { asyncHandler } from "../middlewares/async-handler.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import * as approvalService from "../services/approval.service.js";
import * as approvalReadService from "../services/approval-read.service.js";
import { getExpenseDetail } from "../services/expense-read.service.js";
import { listPendingQuery } from "../schemas/list.schema.js";
import type { ActOnApprovalBody } from "../schemas/approval.schema.js";

/**
 * GET /approvals/pending
 * One page of the expenses waiting for the current user's decision.
 */
export const getPendingApprovals = asyncHandler(
    async (req: Request, res: Response) => {
        const query = listPendingQuery.parse(req.query);
        const page = await approvalReadService.getPendingApprovals(query, req.auth);
        res.status(HTTP_STATUS.OK).json(page);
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
