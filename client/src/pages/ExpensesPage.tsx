import { useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { expenseApi } from '../api/expense.api';
import { getErrorMessage } from '../api/http';
import { toExpenseViewModelList } from '../adapters/expense.adapter';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { Loader } from '../components/Loader';
import { StatusBadge } from '../components/StatusBadge';
import { useAsyncData } from '../hooks/useAsyncData';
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

const loadExpenses = async () => toExpenseViewModelList(await expenseApi.getExpenses());

export default function ExpensesPage() {
    const isAdmin = useAuthStore((s) => s.user?.role === 'ADMIN');
    const addToast = useToastStore((s) => s.addToast);
    const { data: expenses, error, reload } = useAsyncData(loadExpenses);
    const [filter, setFilter] = useState<FilterType>('ALL');
    const [submittingId, setSubmittingId] = useState<string | null>(null);

    if (!expenses) return error ? <ErrorState message={error} onRetry={reload} /> : <Loader />;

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

    // The server already sorts newest first
    const visible = expenses.filter((e) => filter === 'ALL' || e.approvalState === filter);

    const createLink = (
        <Link to="/expenses/new" className="btn btn--primary">
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>add_circle</span>
            Create Expense
        </Link>
    );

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

            {visible.length === 0 ? (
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
            ) : (
                <div className="expenses-list">
                    {visible.map((expense) => (
                        <div key={expense.id} className="expense-card">
                            <Link to={`/expenses/${expense.id}`} className="expense-card-main">
                                <span className="expense-card-amount-row">
                                    <span className="expense-amount">{expense.amountFormatted}</span>
                                    <StatusBadge status={expense.approvalState} />
                                </span>
                                <span className="expense-meta">
                                    <span>{expense.category}</span>
                                    <span className="expense-divider">•</span>
                                    {isAdmin && (
                                        <>
                                            <span>{expense.submitterLabel}</span>
                                            <span className="expense-divider">•</span>
                                        </>
                                    )}
                                    <span>{expense.createdAtLabel}</span>
                                </span>
                            </Link>
                            <div className="expense-card-actions">
                                {expense.isDraft ? (
                                    <button
                                        type="button"
                                        className="submit-pill"
                                        disabled={submittingId !== null}
                                        onClick={() => handleSubmit(expense.id)}
                                    >
                                        {submittingId === expense.id ? 'Submitting...' : 'Submit for approval'}
                                    </button>
                                ) : (
                                    <span className="material-symbols-outlined chevron-icon" aria-hidden="true">
                                        chevron_right
                                    </span>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
