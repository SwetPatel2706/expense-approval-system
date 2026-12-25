import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { Loader } from '../components/Loader';
import { StatusBadge } from '../components/StatusBadge';
import { usePendingApprovals } from '../hooks/usePendingApprovals';
import './ApprovalsPage.css';

export default function ApprovalsPage() {
    // ✅ Single source of truth: pending approvals from server
    const { pendingExpenses, loading, error, reload } = usePendingApprovals();
    const [search, setSearch] = useState('');

    if (loading) return <Loader />;
    if (error) return <ErrorState message={error} onRetry={reload} />;

    const query = search.trim().toLowerCase();
    const matches = pendingExpenses.filter((expense) =>
        [
            expense.submitterLabel,
            expense.category,
            expense.amountFormatted,
            String(expense.amountRaw),
        ].some((text) => text.toLowerCase().includes(query)),
    );

    return (
        <div>
            <header className="page-heading">
                <h2>Pending Approvals</h2>
                <p>Review and action expenses waiting for your decision</p>
            </header>

            {pendingExpenses.length > 0 && (
                <div className="section-filters">
                    <div className="search-bar">
                        <span className="material-symbols-outlined search-icon">search</span>
                        <input
                            type="search"
                            className="search-input"
                            placeholder="Search by person, category or amount"
                            aria-label="Search pending approvals"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                </div>
            )}

            {pendingExpenses.length === 0 ? (
                <EmptyState
                    title="All caught up!"
                    description="You have no pending approvals at this time."
                    icon="check_circle"
                />
            ) : matches.length === 0 ? (
                <EmptyState
                    title="No matches"
                    description={`No pending approvals match "${search.trim()}".`}
                    icon="search_off"
                />
            ) : (
                <div className="approvals-table-container">
                    <table className="expenses-table">
                        <thead>
                            <tr>
                                <th>Amount</th>
                                <th>Category</th>
                                <th>Submitted By</th>
                                <th>Status</th>
                                <th>Created</th>
                                <th className="expenses-table-action">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {matches.map((expense) => (
                                <tr key={expense.id}>
                                    <td className="expenses-table-amount">{expense.amountFormatted}</td>
                                    <td>{expense.category}</td>
                                    <td>
                                        <div className="user-cell">
                                            <div className="user-avatar-small">
                                                {expense.submitterInitials}
                                            </div>
                                            <span className="user-details-name">{expense.submitterLabel}</span>
                                        </div>
                                    </td>
                                    <td>
                                        <StatusBadge status={expense.approvalState} />
                                    </td>
                                    <td>{expense.createdAtLabel}</td>
                                    <td className="expenses-table-action">
                                        <Link
                                            className="btn btn--primary"
                                            to={`/expenses/${expense.id}`}
                                            aria-label={`Review ${expense.amountFormatted} from ${expense.submitterLabel}`}
                                        >
                                            Review
                                        </Link>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
