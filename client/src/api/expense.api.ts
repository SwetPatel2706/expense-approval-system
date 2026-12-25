import { fetchClient } from './client';
import { toQuery } from './http';
import type { ApprovalState, Expense, ExpenseDetail, ExpenseSummary, Page } from '../types';

export interface ExpensePayload {
    amount: number;
    currency: string;
    category: string;
}

export const expenseApi = {
    getExpenses: (params: { state?: ApprovalState; cursor?: string; limit?: number } = {}) =>
        fetchClient<Page<Expense>>(`/expenses${toQuery(params)}`),

    getSummary: () => fetchClient<ExpenseSummary>('/expenses/summary'),

    /** Includes the approval steps and actions, and what the user may do. */
    getExpenseById: (id: string) => fetchClient<ExpenseDetail>(`/expenses/${id}`),

    createExpense: (data: ExpensePayload) =>
        fetchClient<Expense>('/expenses', { method: 'POST', body: JSON.stringify(data) }),

    updateExpense: (id: string, data: ExpensePayload) =>
        fetchClient<Expense>(`/expenses/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

    deleteExpense: (id: string) => fetchClient<void>(`/expenses/${id}`, { method: 'DELETE' }),

    submitExpense: (id: string) => fetchClient<Expense>(`/expenses/${id}/submit`, { method: 'POST' }),

    /** Takes the expense back out of review, as a draft. */
    withdrawExpense: (id: string) => fetchClient<Expense>(`/expenses/${id}/withdraw`, { method: 'POST' }),
};
