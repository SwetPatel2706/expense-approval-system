import { fetchClient } from './client';
import type { Expense } from '../types';

export interface ExpensePayload {
    amount: number;
    currency: string;
    category: string;
}

export const expenseApi = {
    getExpenses: () => fetchClient<Expense[]>('/expenses'),

    /** Includes the approval steps and actions. */
    getExpenseById: (id: string) => fetchClient<Expense>(`/expenses/${id}`),

    createExpense: (data: ExpensePayload) =>
        fetchClient<Expense>('/expenses', { method: 'POST', body: JSON.stringify(data) }),

    updateExpense: (id: string, data: ExpensePayload) =>
        fetchClient<Expense>(`/expenses/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

    deleteExpense: (id: string) => fetchClient<void>(`/expenses/${id}`, { method: 'DELETE' }),

    submitExpense: (id: string) => fetchClient<Expense>(`/expenses/${id}/submit`, { method: 'POST' }),
};
