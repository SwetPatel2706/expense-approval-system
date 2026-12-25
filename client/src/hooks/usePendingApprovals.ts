import { useMemo } from 'react';
import { approvalApi } from '../api/approval.api';
import { toExpenseViewModelList } from '../adapters/expense.adapter';
import type { ExpenseViewModel } from '../adapters/expense.adapter';
import { useAsyncData } from './useAsyncData';

interface UsePendingApprovalsResult {
    pendingExpenses: ExpenseViewModel[];
    /** Set of expense IDs the current user is authorised to act on. O(1) lookup. */
    actionableIds: Set<string>;
    loading: boolean;
    error: string | null;
    reload: () => Promise<void>;
}

const loadPending = async () => toExpenseViewModelList(await approvalApi.getPendingApprovals());

/**
 * Fetches /approvals/pending and exposes the result as view models plus
 * an O(1) actionableIds set.
 *
 * Contract: every ID in actionableIds is 100% server-authorised.
 * Components must use actionableIds.has(id) — not role, approvalState, or activeStep.
 */
export function usePendingApprovals(): UsePendingApprovalsResult {
    const { data, loading, error, reload } = useAsyncData(loadPending);

    // On error: empty — fail safe: hide actions rather than assume eligibility
    return useMemo(() => {
        const pendingExpenses = error ? [] : (data ?? []);
        return {
            pendingExpenses,
            actionableIds: new Set(pendingExpenses.map((e) => e.id)),
            loading,
            error,
            reload,
        };
    }, [data, error, loading, reload]);
}
