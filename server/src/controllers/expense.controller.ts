import type { Request, Response } from "express";
import { asyncHandler } from "../middlewares/async-handler.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import * as expenseService from "../services/expense.service.js";
import * as expenseReadService from "../services/expense-read.service.js";
import * as approvalService from "../services/approval.service.js";
import { listExpensesQuery } from "../schemas/list.schema.js";
import type { CreateExpenseBody, UpdateExpenseBody } from "../schemas/expense.schema.js";

/**
 * GET /expenses
 * One page of the expenses visible to the current user.
 */
export const getExpenses = asyncHandler(
  async (req: Request, res: Response) => {
    const query = listExpensesQuery.parse(req.query);
    res.status(HTTP_STATUS.OK).json(await expenseReadService.listExpenses(query, req.auth));
  }
);

/**
 * GET /expenses/summary
 * Counts and totals for the dashboard.
 */
export const getExpenseSummary = asyncHandler(
  async (req: Request, res: Response) => {
    res.status(HTTP_STATUS.OK).json(await expenseReadService.getExpenseSummary(req.auth));
  }
);

/**
 * GET /expenses/:id
 * Get a specific expense with its approval history.
 */
export const getExpenseById = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    const expense = await expenseReadService.getExpenseDetail(id as string, req.auth);
    res.status(HTTP_STATUS.OK).json(expense);
  }
);

/**
 * POST /expenses
 * Create a new expense.
 */
export const createExpense = asyncHandler(
  async (req: Request, res: Response) => {
    const expense = await expenseService.createExpense(req.body as CreateExpenseBody, req.auth);
    res.status(HTTP_STATUS.CREATED).json(expense);
  }
);

/**
 * PATCH /expenses/:id
 * Edit a draft.
 */
export const updateExpense = asyncHandler(
  async (req: Request, res: Response) => {
    const expense = await expenseService.updateExpense(
      req.params.id as string,
      req.body as UpdateExpenseBody,
      req.auth
    );
    res.status(HTTP_STATUS.OK).json(expense);
  }
);

/**
 * DELETE /expenses/:id
 * Delete a draft.
 */
export const deleteExpense = asyncHandler(
  async (req: Request, res: Response) => {
    await expenseService.deleteExpense(req.params.id as string, req.auth);
    res.sendStatus(HTTP_STATUS.NO_CONTENT);
  }
);

/**
 * POST /expenses/:id/submit
 * Submit an expense for approval.
 */
export const submitExpense = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    const expense = await approvalService.startApprovalFlow(id as string, req.auth);
    res.status(HTTP_STATUS.OK).json(expense);
  }
);

/**
 * POST /expenses/:id/withdraw
 * Take an expense back out of review so it can be corrected.
 */
export const withdrawExpense = asyncHandler(
  async (req: Request, res: Response) => {
    const expense = await approvalService.withdrawExpense(req.params.id as string, req.auth);
    res.status(HTTP_STATUS.OK).json(expense);
  }
);
