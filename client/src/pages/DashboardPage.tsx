import { Link } from 'react-router-dom';
import { expenseApi } from '../api/expense.api';
import { toExpenseViewModelList } from '../adapters/expense.adapter';
import { sumByCurrency } from '../adapters/money';
import { getDisplayName } from '../adapters/person';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { Loader } from '../components/Loader';
import { StatusBadge } from '../components/StatusBadge';
import { useAsyncData } from '../hooks/useAsyncData';
import { usePendingApprovals } from '../hooks/usePendingApprovals';
import { useAuthStore } from '../store/useAuthStore';
import type { ApprovalState } from '../types';
import './DashboardPage.css';

const loadExpenses = async () => toExpenseViewModelList(await expenseApi.getExpenses());

export default function DashboardPage() {
    const user = useAuthStore((s) => s.user);
    const { data: expenses, error, reload } = useAsyncData(loadExpenses);
    const pending = usePendingApprovals();
    const isAdmin = user?.role === 'ADMIN';

    if (!expenses) return error ? <ErrorState message={error} onRetry={reload} /> : <Loader />;

    // Display-only stats computed from adapter view models
    const submittedTotals = sumByCurrency(expenses.filter((e) => !e.isDraft));
    const count = (state: ApprovalState) => expenses.filter((e) => e.approvalState === state).length;

    return (
        <div>
            <header className="page-heading">
                <h2>Dashboard</h2>
                <p>
                    Welcome back{user && `, ${getDisplayName(user)}`}
                    {isAdmin && '. These figures cover your whole company.'}
                </p>
            </header>

            {/* Summary Cards */}
            <section className="dashboard-grid">
                <div className="summary-card">
                    <div className="card-header">
                        <span className="card-label">Total Submitted</span>
                        <span className="material-symbols-outlined card-icon icon-primary">payments</span>
                    </div>
                    <p className="card-value">{submittedTotals[0] ?? '—'}</p>
                    {submittedTotals.length > 1 && (
                        <p className="card-extra">+ {submittedTotals.slice(1).join(' + ')}</p>
                    )}
                </div>

                <div className="summary-card">
                    <div className="card-header">
                        <span className="card-label">In Review</span>
                        <span className="material-symbols-outlined card-icon icon-blue">visibility</span>
                    </div>
                    <p className="card-value">{count('IN_REVIEW')}</p>
                </div>

                <div className="summary-card">
                    <div className="card-header">
                        <span className="card-label">Approved</span>
                        <span className="material-symbols-outlined card-icon icon-emerald">check_circle</span>
                    </div>
                    <p className="card-value">{count('APPROVED')}</p>
                </div>

                <div className="summary-card">
                    <div className="card-header">
                        <span className="card-label">Rejected</span>
                        <span className="material-symbols-outlined card-icon icon-rose">cancel</span>
                    </div>
                    <p className="card-value">{count('REJECTED')}</p>
                </div>
            </section>

            {/* Pending approvals — the server returns none for employees */}
            {pending.error && (
                <p className="dashboard-warning" role="alert">
                    Pending approvals could not be loaded: {pending.error}
                </p>
            )}
            {pending.pendingExpenses.length > 0 && (
                <section className="dashboard-section">
                    <div className="section-header">
                        <h3 className="section-title">Pending Your Approval ({pending.pendingExpenses.length})</h3>
                        <Link to="/approvals" className="link-action">View All</Link>
                    </div>
                    <div className="recent-list">
                        {pending.pendingExpenses.slice(0, 3).map((expense) => (
                            <div key={expense.id} className="recent-item">
                                <div className="item-left">
                                    <span className="item-amount">{expense.amountFormatted}</span>
                                    <span className="item-category">
                                        {expense.category} • by {expense.submitterLabel}
                                    </span>
                                </div>
                                <div className="item-right">
                                    <Link to={`/expenses/${expense.id}`} className="btn btn--primary">Review</Link>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Recent Expenses */}
            <section className="dashboard-section">
                <div className="section-header">
                    <h3 className="section-title">Recent Expenses</h3>
                    <Link to="/expenses" className="link-action">View All</Link>
                </div>

                {expenses.length === 0 ? (
                    <EmptyState
                        title="No expenses yet"
                        description={
                            isAdmin
                                ? 'Expenses appear here once your team submits them.'
                                : 'Create your first expense request to get started.'
                        }
                        action={
                            isAdmin ? (
                                <Link to="/admin/users" className="btn btn--primary">Invite your team</Link>
                            ) : (
                                <Link to="/expenses/new" className="btn btn--primary">Create Expense</Link>
                            )
                        }
                    />
                ) : (
                    <div className="recent-list">
                        {expenses.slice(0, 5).map((expense) => (
                            <Link
                                key={expense.id}
                                to={`/expenses/${expense.id}`}
                                className="recent-item recent-item-button"
                            >
                                <div className="item-left">
                                    <span className="item-amount">{expense.amountFormatted}</span>
                                    <span className="item-category">
                                        {expense.category}
                                        {isAdmin && ` • ${expense.submitterLabel}`}
                                    </span>
                                </div>
                                <div className="item-right">
                                    <StatusBadge status={expense.approvalState} />
                                    <div className="item-date">{expense.createdAtLabel}</div>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}
