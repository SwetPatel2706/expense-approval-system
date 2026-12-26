import { fetchClient } from './client';
import { toQuery } from './http';
import type { Expense, Page } from '../types';

export interface ActOnApprovalPayload {
    /** The step on screen. The server refuses the decision if the expense has changed since. */
    stepId: string;
    action: 'APPROVE' | 'REJECT';
    comment?: string;
}

export const approvalApi = {
    /** Expenses the current user can decide on now, oldest first. */
    getPendingApprovals: (params: { q?: string; cursor?: string; limit?: number } = {}) =>
        fetchClient<Page<Expense>>(`/approvals/pending${toQuery(params)}`),

    actOnApproval: (expenseId: string, data: ActOnApprovalPayload) =>
        fetchClient<Expense>(`/approvals/${expenseId}/act`, {
            method: 'POST',
            body: JSON.stringify(data),
        }),
};
