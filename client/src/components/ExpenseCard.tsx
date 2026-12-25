import { Link } from 'react-router-dom';
import type { ExpenseViewModel } from '../adapters/expense.adapter';
import { StatusBadge } from './StatusBadge';
import './ExpenseCard.css';

interface ExpenseCardProps {
    expense: ExpenseViewModel;
    showSubmitter?: boolean;
    /** Omit when the user can't submit this expense */
    onSubmit?: () => void;
    isSubmitting?: boolean;
    disabled?: boolean;
}

export const ExpenseCard = ({ expense, showSubmitter, onSubmit, isSubmitting, disabled }: ExpenseCardProps) => (
    <div className="expense-card">
        <Link to={`/expenses/${expense.id}`} className="expense-card-main">
            <span className="expense-card-amount-row">
                <span className="expense-amount">{expense.amountFormatted}</span>
                <StatusBadge status={expense.approvalState} />
            </span>
            <span className="expense-meta">
                <span>{expense.category}</span>
                <span className="expense-divider">•</span>
                {showSubmitter && (
                    <>
                        <span>{expense.submitterLabel}</span>
                        <span className="expense-divider">•</span>
                    </>
                )}
                <span>{expense.createdAtLabel}</span>
            </span>
        </Link>
        <div className="expense-card-actions">
            {onSubmit ? (
                <button type="button" className="submit-pill" disabled={disabled} onClick={onSubmit}>
                    {isSubmitting ? 'Submitting...' : 'Submit for approval'}
                </button>
            ) : (
                <span className="material-symbols-outlined chevron-icon" aria-hidden="true">chevron_right</span>
            )}
        </div>
    </div>
);
