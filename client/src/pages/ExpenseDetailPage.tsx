import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, XCircle, CircleDot, Circle } from 'lucide-react';
import clsx from 'clsx';
import { expenseApi } from '../api/expense.api';
import { getErrorMessage } from '../api/http';
import { toExpenseViewModel } from '../adapters/expense.adapter';
import type { ApprovalActionViewModel, ApprovalStepViewModel } from '../adapters/expense.adapter';
import { ROLE_LABELS } from '../adapters/person';
import { ErrorState } from '../components/ErrorState';
import { Loader } from '../components/Loader';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';
import { useApprovalAction } from '../hooks/useApprovalAction';
import { useAsyncData } from '../hooks/useAsyncData';
import { usePendingApprovals } from '../hooks/usePendingApprovals';
import { useAuthStore } from '../store/useAuthStore';
import { useToastStore } from '../store/useToastStore';
import './ExpenseDetailPage.css';

type Dialog = 'APPROVE' | 'REJECT' | 'DELETE';

export default function ExpenseDetailPage() {
    const { id = '' } = useParams<{ id: string }>();
    // Keyed so that no state carries over from one expense to the next
    return <ExpenseDetail key={id} id={id} />;
}

function ExpenseDetail({ id }: { id: string }) {
    const navigate = useNavigate();
    const addToast = useToastStore((s) => s.addToast);
    const userId = useAuthStore((s) => s.user?.id);

    const load = useCallback(async () => toExpenseViewModel(await expenseApi.getExpenseById(id)), [id]);
    const { data: expense, error: loadError, reload } = useAsyncData(load);

    // ✅ Authoritative source: server determines eligibility — no role/step inference
    const pending = usePendingApprovals();
    const approval = useApprovalAction(id);

    const [dialog, setDialog] = useState<Dialog | null>(null);
    const [comment, setComment] = useState('');
    const [savingDraft, setSavingDraft] = useState(false);

    if (!expense) return loadError ? <ErrorState message={loadError} onRetry={reload} /> : <Loader />;

    const canAct = pending.actionableIds.has(id);
    const canEditDraft = expense.isDraft && expense.ownerId === userId;

    const openDialog = (type: Dialog) => {
        setComment('');
        approval.clearError();
        setDialog(type);
    };

    const submitDecision = async (action: 'APPROVE' | 'REJECT') => {
        const outcome = await approval.act(action, comment);
        if (outcome === 'error') return; // The dialog shows the error and allows a retry

        // Reload both: the timeline changed and this expense is no longer actionable
        await Promise.all([reload(), pending.reload()]);
        setDialog(null);

        if (outcome === 'success') {
            addToast(`Expense ${action === 'APPROVE' ? 'approved' : 'rejected'}`, 'success');
        } else {
            addToast('Someone else already actioned this expense. Showing the latest state.', 'info');
        }
    };

    const submitDraft = async () => {
        setSavingDraft(true);
        try {
            await expenseApi.submitExpense(id);
            addToast('Expense submitted for approval', 'success');
        } catch (err) {
            addToast(getErrorMessage(err, 'Failed to submit expense'), 'error');
        }
        await reload();
        setSavingDraft(false);
    };

    const deleteDraft = async () => {
        setSavingDraft(true);
        try {
            await expenseApi.deleteExpense(id);
            addToast('Draft deleted', 'success');
            navigate('/expenses', { replace: true });
        } catch (err) {
            addToast(getErrorMessage(err, 'Failed to delete draft'), 'error');
            setDialog(null);
            setSavingDraft(false);
            await reload();
        }
    };

    return (
        <div className="expense-detail-page">
            <div className="detail-header">
                <div className="page-heading">
                    <h2>Expense Details</h2>
                    <p>ID: {expense.id}</p>
                </div>
                <StatusBadge status={expense.approvalState} />
            </div>

            <div className="detail-grid">
                {/* Main Details */}
                <div className="detail-card">
                    <h3 className="detail-title">Summary</h3>
                    <div className="detail-row">
                        <span className="detail-label">Amount</span>
                        <span className="detail-value">{expense.amountFormatted}</span>
                    </div>
                    <div className="detail-row">
                        <span className="detail-label">Category</span>
                        <span className="detail-value">{expense.category}</span>
                    </div>
                    <div className="detail-row">
                        <span className="detail-label">Created By</span>
                        <span className="detail-value">{expense.submitterLabel}</span>
                    </div>
                    <div className="detail-row">
                        <span className="detail-label">Created On</span>
                        <span className="detail-value">{expense.createdAtLabel}</span>
                    </div>

                    {canEditDraft && (
                        <div className="action-bar">
                            <button
                                type="button"
                                className="btn btn--primary"
                                onClick={submitDraft}
                                disabled={savingDraft}
                            >
                                Submit for approval
                            </button>
                            <Link className="btn btn--secondary" to={`/expenses/${id}/edit`}>Edit</Link>
                            <button
                                type="button"
                                className="btn btn--secondary"
                                onClick={() => openDialog('DELETE')}
                                disabled={savingDraft}
                            >
                                Delete
                            </button>
                        </div>
                    )}

                    {canAct && (
                        <div className="action-bar">
                            <button type="button" className="btn btn--danger" onClick={() => openDialog('REJECT')}>
                                Reject
                            </button>
                            <button type="button" className="btn btn--success" onClick={() => openDialog('APPROVE')}>
                                Approve
                            </button>
                        </div>
                    )}
                </div>

                {/* Timeline */}
                <div>
                    <h3 className="timeline-title">Approval Timeline</h3>
                    <div className="timeline-container">
                        <TimelineItem
                            title={expense.submitterLabel}
                            date={expense.createdAtLabel}
                            state={expense.isDraft ? 'current' : 'completed'}
                            status={expense.isDraft ? 'Draft, not submitted yet' : 'Submitted'}
                        />

                        {expense.approvalSteps.map((step) => (
                            <TimelineItem
                                key={step.id}
                                title={`${ROLE_LABELS[step.approverRole]} approval`}
                                {...describeStep(step, expense.approvalState === 'REJECTED')}
                            />
                        ))}
                    </div>
                </div>
            </div>

            <Modal
                isOpen={dialog === 'APPROVE' || dialog === 'REJECT'}
                onClose={() => setDialog(null)}
                title={dialog === 'APPROVE' ? 'Approve Expense' : 'Reject Expense'}
            >
                <p className="dialog-text">
                    {dialog === 'APPROVE'
                        ? `Approve ${expense.amountFormatted} for ${expense.submitterLabel}?`
                        : 'Please provide a reason for rejecting this expense.'}
                </p>

                <textarea
                    className="form-input dialog-comment"
                    rows={3}
                    maxLength={1000}
                    aria-label={dialog === 'REJECT' ? 'Rejection reason' : 'Comment'}
                    placeholder={dialog === 'REJECT' ? 'Rejection reason (required)...' : 'Optional comment...'}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                />

                {approval.error && <p className="error-msg" role="alert">{approval.error}</p>}

                <div className="dialog-actions">
                    <button type="button" className="btn btn--secondary" onClick={() => setDialog(null)}>
                        Cancel
                    </button>
                    <button
                        type="button"
                        className={clsx('btn', dialog === 'APPROVE' ? 'btn--success' : 'btn--danger')}
                        onClick={() => submitDecision(dialog === 'APPROVE' ? 'APPROVE' : 'REJECT')}
                        disabled={approval.loading || (dialog === 'REJECT' && !comment.trim())}
                    >
                        {approval.loading
                            ? 'Processing...'
                            : `Confirm ${dialog === 'APPROVE' ? 'Approval' : 'Rejection'}`}
                    </button>
                </div>
            </Modal>

            <Modal isOpen={dialog === 'DELETE'} onClose={() => setDialog(null)} title="Delete Draft">
                <p className="dialog-text">Delete this {expense.amountFormatted} draft? You can't undo this.</p>
                <div className="dialog-actions">
                    <button type="button" className="btn btn--secondary" onClick={() => setDialog(null)}>
                        Cancel
                    </button>
                    <button
                        type="button"
                        className="btn btn--danger"
                        onClick={deleteDraft}
                        disabled={savingDraft}
                    >
                        Delete draft
                    </button>
                </div>
            </Modal>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────
// Timeline sub-component — display only, no business logic
// ─────────────────────────────────────────────────────────────────

type TimelineState = 'completed' | 'rejected' | 'current' | 'upcoming';

function describeStep(step: ApprovalStepViewModel, flowRejected: boolean) {
    const latestAction = step.actions[step.actions.length - 1] as ApprovalActionViewModel | undefined;
    const by = latestAction ? ` by ${latestAction.actorLabel}` : '';

    if (step.status === 'APPROVED') {
        return { state: 'completed' as const, status: `Approved${by}`, latestAction };
    }
    if (step.status === 'REJECTED') {
        return { state: 'rejected' as const, status: `Rejected${by}`, latestAction };
    }
    if (step.isActive) {
        return { state: 'current' as const, status: 'Pending review' };
    }
    return { state: 'upcoming' as const, status: flowRejected ? 'Not needed' : 'Waiting for earlier approval' };
}

const TIMELINE_ICONS = {
    completed: CheckCircle2,
    rejected: XCircle,
    current: CircleDot,
    upcoming: Circle,
};

interface TimelineItemProps {
    title: string;
    status: string;
    state: TimelineState;
    date?: string;
    latestAction?: ApprovalActionViewModel;
}

function TimelineItem({ title, status, state, date, latestAction }: TimelineItemProps) {
    const Icon = TIMELINE_ICONS[state];

    return (
        <div className="timeline-item">
            <div className="timeline-line"></div>
            <div className={clsx('timeline-icon', state)}>
                <Icon size={20} />
            </div>
            <div className="timeline-content">
                <div className="timeline-header">
                    <span className="timeline-role">{title}</span>
                    <span className="timeline-date">{latestAction?.createdAtLabel ?? date}</span>
                </div>
                <div className="timeline-status">{status}</div>
                {latestAction?.comment && (
                    <div className="timeline-comment">"{latestAction.comment}"</div>
                )}
            </div>
        </div>
    );
}
