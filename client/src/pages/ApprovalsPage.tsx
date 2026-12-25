import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { approvalApi } from '../api/approval.api';
import { toExpensePage } from '../adapters/expense.adapter';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { InlineError } from '../components/InlineError';
import { Loader } from '../components/Loader';
import { LoadMore } from '../components/LoadMore';
import { StatusBadge } from '../components/StatusBadge';
import { useDebounced } from '../hooks/useDebounced';
import { usePagedData } from '../hooks/usePagedData';
import './ApprovalsPage.css';

export default function ApprovalsPage() {
    const [search, setSearch] = useState('');
    const query = useDebounced(search.trim());

    const load = useCallback(
        async (cursor?: string) => toExpensePage(await approvalApi.getPendingApprovals({ q: query, cursor })),
        [query],
    );
    const { items: expenses, hasMore, loadingMore, error, loadMore, reload } = usePagedData(load);
    const hasNothingPending = expenses?.length === 0 && !query && !search;

    return (
        <div>
            <header className="page-heading">
                <h2>Pending Approvals</h2>
                <p>Review and action expenses waiting for your decision</p>
            </header>

            {!hasNothingPending && (
                <div className="section-filters">
                    <div className="search-bar">
                        <span className="material-symbols-outlined search-icon" aria-hidden="true">search</span>
                        <input
                            type="search"
                            className="search-input"
                            placeholder="Search by person, category or exact amount"
                            maxLength={100}
                            aria-label="Search pending approvals"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                </div>
            )}

            {!expenses ? (
                error ? <ErrorState message={error} onRetry={reload} /> : <Loader />
            ) : hasNothingPending ? (
                <EmptyState
                    title="All caught up!"
                    description="You have no pending approvals at this time."
                    icon="check_circle"
                />
            ) : expenses.length === 0 ? (
                <EmptyState
                    title="No matches"
                    description={`No pending approvals match "${query}".`}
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
                            {expenses.map((expense) => (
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

            {expenses && error && <InlineError message={error} onRetry={reload} />}
            <LoadMore hasMore={hasMore} loading={loadingMore} onClick={loadMore} />
        </div>
    );
}
