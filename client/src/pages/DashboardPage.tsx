import { Link } from 'react-router-dom';
import { approvalApi } from '../api/approval.api';
import { expenseApi } from '../api/expense.api';
import { toExpensePage } from '../adapters/expense.adapter';
import { formatMoney } from '../adapters/money';
import { getDisplayName } from '../adapters/person';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { Loader } from '../components/Loader';
import { StatusBadge } from '../components/StatusBadge';
import { useAsyncData } from '../hooks/useAsyncData';
import { useAuthStore } from '../store/useAuthStore';
import './DashboardPage.css';

const loadDashboard = async () => {
    const [summary, recent, pending] = await Promise.all([
        expenseApi.getSummary(),
        expenseApi.getExpenses({ limit: 5 }),
        approvalApi.getPendingApprovals({ limit: 3 }),
    ]);
    return { summary, recent: toExpensePage(recent).items, pending: toExpensePage(pending).items };
};

export default function DashboardPage() {
    const user = useAuthStore((s) => s.user);
    const { data, error, reload } = useAsyncData(loadDashboard);
    const isAdmin = user?.role === 'ADMIN';

    if (!data) return error ? <ErrorState message={error} onRetry={reload} /> : <Loader />;

    const { summary, recent, pending } = data;
    const submittedTotals = summary.submittedTotals.map(({ amount, currency }) => formatMoney(Number(amount), currency));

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
                        <span className="material-symbols-outlined card-icon icon-primary" aria-hidden="true">payments</span>
                    </div>
                    <p className="card-value">{submittedTotals[0] ?? '—'}</p>
                    {submittedTotals.length > 1 && (
                        <p className="card-extra">+ {submittedTotals.slice(1).join(' + ')}</p>
                    )}
                </div>

                <div className="summary-card">
                    <div className="card-header">
                        <span className="card-label">In Review</span>
                        <span className="material-symbols-outlined card-icon icon-blue" aria-hidden="true">visibility</span>
                    </div>
                    <p className="card-value">{summary.counts.IN_REVIEW}</p>
                </div>

                <div className="summary-card">
                    <div className="card-header">
                        <span className="card-label">Approved</span>
                        <span className="material-symbols-outlined card-icon icon-emerald" aria-hidden="true">check_circle</span>
                    </div>
                    <p className="card-value">{summary.counts.APPROVED}</p>
                </div>

                <div className="summary-card">
                    <div className="card-header">
                        <span className="card-label">Rejected</span>
                        <span className="material-symbols-outlined card-icon icon-rose" aria-hidden="true">cancel</span>
                    </div>
                    <p className="card-value">{summary.counts.REJECTED}</p>
                </div>
            </section>

            {/* Pending approvals — the server returns none for employees */}
            {pending.length > 0 && (
                <section className="dashboard-section">
                    <div className="section-header">
                        <h3 className="section-title">Pending Your Approval ({summary.awaitingMyDecision})</h3>
                        <Link to="/approvals" className="link-action">View All</Link>
                    </div>
                    <div className="recent-list">
                        {pending.map((expense) => (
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

                {recent.length === 0 ? (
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
                        {recent.map((expense) => (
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
