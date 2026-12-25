import { fetchClient } from './client';
import type { Expense } from '../types';

export interface ActOnApprovalPayload {
    action: 'APPROVE' | 'REJECT';
    comment?: string;
}

export const approvalApi = {
    /**
     * Returns expenses that are 100% actionable by the current user.
     * This is the ONLY authoritative source of action eligibility.
     */
    getPendingApprovals: () => fetchClient<Expense[]>('/approvals/pending'),

    actOnApproval: (expenseId: string, data: ActOnApprovalPayload) =>
        fetchClient<Expense>(`/approvals/${expenseId}/act`, {
            method: 'POST',
            body: JSON.stringify(data),
        }),
};
