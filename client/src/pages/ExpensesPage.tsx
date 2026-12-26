import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { expenseApi } from '../api/expense.api';
import { getErrorMessage } from '../api/http';
import { toExpensePage } from '../adapters/expense.adapter';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { ExpenseCard } from '../components/ExpenseCard';
import { InlineError } from '../components/InlineError';
import { Loader } from '../components/Loader';
import { LoadMore } from '../components/LoadMore';
import { usePagedData } from '../hooks/usePagedData';
import { useAuthStore } from '../store/useAuthStore';
import { useToastStore } from '../store/useToastStore';
import type { ApprovalState } from '../types';
import './ExpensesPage.css';

const FILTER_LABELS: Record<'ALL' | ApprovalState, string> = {
    ALL: 'All',
    DRAFT: 'Draft',
    IN_REVIEW: 'In review',
    APPROVED: 'Approved',
    REJECTED: 'Rejected',
};
type FilterType = keyof typeof FILTER_LABELS;

export default function ExpensesPage() {
    const user = useAuthStore((s) => s.user);
    const isAdmin = user?.role === 'ADMIN';
    const addToast = useToastStore((s) => s.addToast);
    const [filter, setFilter] = useState<FilterType>('ALL');
    const [submittingId, setSubmittingId] = useState<string | null>(null);

    const load = useCallback(
        async (cursor?: string) =>
            toExpensePage(await expenseApi.getExpenses({ cursor, state: filter === 'ALL' ? undefined : filter })),
        [filter],
    );
    const { items: expenses, hasMore, loadingMore, error, loadMore, reload } = usePagedData(load);

    const handleSubmit = async (id: string) => {
        setSubmittingId(id);
        try {
            await expenseApi.submitExpense(id);
            addToast('Expense submitted for approval', 'success');
        } catch (err) {
            addToast(getErrorMessage(err, 'Failed to submit expense'), 'error');
        }
        await reload();
        setSubmittingId(null);
    };

    const createLink = (
        <Link to="/expenses/new" className="btn btn--primary">
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">add_circle</span>
            Create Expense
        </Link>
    );

    const renderList = () => {
        if (!expenses) return error ? <ErrorState message={error} onRetry={reload} /> : <Loader />;

        if (expenses.length === 0) {
            return (
                <EmptyState
                    title={filter === 'ALL' ? 'No expenses yet' : `No ${FILTER_LABELS[filter].toLowerCase()} expenses`}
                    description={
                        filter !== 'ALL'
                            ? 'Try another filter.'
                            : isAdmin
                                ? 'Expenses appear here once your team submits them.'
                                : 'Create a new expense to get started.'
                    }
                    action={filter === 'ALL' && !isAdmin && createLink}
                />
            );
        }

        return (
            <>
                <div className="expenses-list">
                    {expenses.map((expense) => (
                        <ExpenseCard
                            key={expense.id}
                            expense={expense}
                            showSubmitter={isAdmin}
                            onSubmit={
                                expense.isDraft && expense.ownerId === user?.id
                                    ? () => handleSubmit(expense.id)
                                    : undefined
                            }
                            isSubmitting={submittingId === expense.id}
                            disabled={submittingId !== null}
                        />
                    ))}
                </div>
                {error && <InlineError message={error} onRetry={reload} />}
                <LoadMore hasMore={hasMore} loading={loadingMore} onClick={loadMore} />
            </>
        );
    };

    return (
        <div>
            <header className="expenses-header page-heading">
                <div>
                    <h2>{isAdmin ? 'Company Expenses' : 'My Expenses'}</h2>
                    <p>
                        {isAdmin
                            ? 'Every expense submitted in your company'
                            : 'Track and manage your reimbursement requests'}
                    </p>
                </div>
                {!isAdmin && createLink}
            </header>

            <div className="tabs-container">
                {(Object.keys(FILTER_LABELS) as FilterType[])
                    .filter((f) => !(isAdmin && f === 'DRAFT'))
                    .map((f) => (
                        <button
                            key={f}
                            type="button"
                            className={clsx('tab-btn', filter === f && 'active')}
                            aria-pressed={filter === f}
                            onClick={() => setFilter(f)}
                        >
                            {FILTER_LABELS[f]}
                        </button>
                    ))}
            </div>

            {renderList()}
        </div>
    );
}
