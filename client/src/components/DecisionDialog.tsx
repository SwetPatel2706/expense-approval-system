import { useState } from 'react';
import clsx from 'clsx';
import { Modal } from './Modal';
import './DecisionDialog.css';

interface DecisionDialogProps {
    action: 'APPROVE' | 'REJECT';
    amount: string;
    submitter: string;
    loading: boolean;
    error: string | null;
    onConfirm: (comment: string) => void;
    onClose: () => void;
}

/** Asks for a comment (required when rejecting) before a decision is sent. */
export function DecisionDialog({ action, amount, submitter, loading, error, onConfirm, onClose }: DecisionDialogProps) {
    const [comment, setComment] = useState('');
    const isApproval = action === 'APPROVE';

    return (
        <Modal isOpen onClose={onClose} title={isApproval ? 'Approve Expense' : 'Reject Expense'}>
            <p className="dialog-text">
                {isApproval
                    ? `Approve ${amount} for ${submitter}?`
                    : 'Please provide a reason for rejecting this expense.'}
            </p>

            <textarea
                className="form-input dialog-comment"
                rows={3}
                maxLength={1000}
                aria-label={isApproval ? 'Comment' : 'Rejection reason'}
                placeholder={isApproval ? 'Optional comment...' : 'Rejection reason (required)...'}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
            />

            {error && <p className="error-msg" role="alert">{error}</p>}

            <div className="dialog-actions">
                <button type="button" className="btn btn--secondary" onClick={onClose}>Cancel</button>
                <button
                    type="button"
                    className={clsx('btn', isApproval ? 'btn--success' : 'btn--danger')}
                    onClick={() => onConfirm(comment)}
                    disabled={loading || (!isApproval && !comment.trim())}
                >
                    {loading ? 'Processing...' : `Confirm ${isApproval ? 'Approval' : 'Rejection'}`}
                </button>
            </div>
        </Modal>
    );
}
