import { useState } from 'react';
import { approvalApi } from '../api/approval.api';
import { ApiError, getErrorMessage } from '../api/http';

export type ApprovalOutcome = 'success' | 'conflict' | 'error';

export interface UseApprovalActionResult {
    act: (stepId: string, action: 'APPROVE' | 'REJECT', comment?: string) => Promise<ApprovalOutcome>;
    loading: boolean;
    error: string | null;
    clearError: () => void;
}

/**
 * Encapsulates a single approval action (APPROVE | REJECT) for the given expense.
 *
 *  - 'success'  → the caller should reload the expense and the pending list
 *  - 'conflict' → 409, someone else acted or the expense changed; the caller should reload too
 *  - 'error'    → anything else; `error` holds the message and a retry is possible
 *
 * The outcome is returned rather than stored, because state set by `act` is not
 * visible to the function that awaited it until the next render.
 */
export function useApprovalAction(expenseId: string): UseApprovalActionResult {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const act = async (
        stepId: string,
        action: 'APPROVE' | 'REJECT',
        comment?: string,
    ): Promise<ApprovalOutcome> => {
        setLoading(true);
        setError(null);

        try {
            await approvalApi.actOnApproval(expenseId, {
                stepId,
                action,
                comment: comment?.trim() || undefined,
            });
            return 'success';
        } catch (err: unknown) {
            if (err instanceof ApiError && err.status === 409) return 'conflict';
            setError(getErrorMessage(err, `Failed to ${action.toLowerCase()} expense`));
            return 'error';
        } finally {
            setLoading(false);
        }
    };

    return { act, loading, error, clearError: () => setError(null) };
}
