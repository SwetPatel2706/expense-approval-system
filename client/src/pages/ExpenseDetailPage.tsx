import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { expenseApi } from '../api/expense.api';
import { getErrorMessage } from '../api/http';
import { toExpenseDetailViewModel } from '../adapters/expense.adapter';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DecisionDialog } from '../components/DecisionDialog';
import { ErrorState } from '../components/ErrorState';
import { InlineError } from '../components/InlineError';
import { Loader } from '../components/Loader';
import { StatusBadge } from '../components/StatusBadge';
import { ApprovalStepItem, TimelineItem } from '../components/TimelineItem';
import { useApprovalAction } from '../hooks/useApprovalAction';
import { useAsyncData } from '../hooks/useAsyncData';
import { useToastStore } from '../store/useToastStore';
import './ExpenseDetailPage.css';

type Dialog = 'APPROVE' | 'REJECT' | 'DELETE' | 'WITHDRAW';

export default function ExpenseDetailPage() {
    const { id = '' } = useParams<{ id: string }>();
    // Keyed so that no state carries over from one expense to the next
    return <ExpenseDetail key={id} id={id} />;
}

function ExpenseDetail({ id }: { id: string }) {
    const navigate = useNavigate();
    const addToast = useToastStore((s) => s.addToast);

    const load = useCallback(async () => toExpenseDetailViewModel(await expenseApi.getExpenseById(id)), [id]);
    const { data: expense, error: loadError, reload } = useAsyncData(load);
    const approval = useApprovalAction(id);

    const [dialog, setDialog] = useState<Dialog | null>(null);
    const [saving, setSaving] = useState(false);

    if (!expense) return loadError ? <ErrorState message={loadError} onRetry={reload} /> : <Loader />;

    // The server decides what is allowed; no role or state rules are repeated here
    const { canEdit, canWithdraw, canDecide } = expense.permissions;

    const openDialog = (type: Dialog) => {
        approval.clearError();
        setDialog(type);
    };
    const closeDialog = () => setDialog(null);

    const submitDecision = async (action: 'APPROVE' | 'REJECT', comment: string) => {
        const stepId = expense.approvalSteps.find((step) => step.isActive)?.id ?? '';
        const outcome = await approval.act(stepId, action, comment);
        if (outcome === 'error') return; // The dialog shows the error and allows a retry

        await reload();
        closeDialog();

        if (outcome === 'success') {
            addToast(`Expense ${action === 'APPROVE' ? 'approved' : 'rejected'}`, 'success');
        } else {
            addToast('This expense changed in the meantime. Showing the latest state.', 'info');
        }
    };

    /** Runs a change to the user's own expense, then shows the latest state. */
    const change = async (request: () => Promise<unknown>, done: string, failed: string) => {
        setSaving(true);
        try {
            await request();
            addToast(done, 'success');
        } catch (err) {
            addToast(getErrorMessage(err, failed), 'error');
        }
        await reload();
        closeDialog();
        setSaving(false);
    };

    const submitDraft = () =>
        change(() => expenseApi.submitExpense(id), 'Expense submitted for approval', 'Failed to submit expense');

    const withdraw = () =>
        change(() => expenseApi.withdrawExpense(id), 'Expense withdrawn. You can edit it again.', 'Failed to withdraw expense');

    const deleteDraft = async () => {
        setSaving(true);
        try {
            await expenseApi.deleteExpense(id);
            addToast('Draft deleted', 'success');
            navigate('/expenses', { replace: true });
        } catch (err) {
            addToast(getErrorMessage(err, 'Failed to delete draft'), 'error');
            closeDialog();
            setSaving(false);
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

            {loadError && <InlineError message={`Could not refresh: ${loadError}`} onRetry={reload} />}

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

                    {canEdit && (
                        <div className="action-bar">
                            <button type="button" className="btn btn--primary" onClick={submitDraft} disabled={saving}>
                                Submit for approval
                            </button>
                            <Link className="btn btn--secondary" to={`/expenses/${id}/edit`}>Edit</Link>
                            <button
                                type="button"
                                className="btn btn--secondary"
                                onClick={() => openDialog('DELETE')}
                                disabled={saving}
                            >
                                Delete
                            </button>
                        </div>
                    )}

                    {canWithdraw && (
                        <div className="action-bar">
                            <button type="button" className="btn btn--secondary" onClick={() => openDialog('WITHDRAW')}>
                                Withdraw
                            </button>
                        </div>
                    )}

                    {canDecide && (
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
                        {expense.approvalSteps.filter((step) => step.isSuperseded).map((step) => (
                            <ApprovalStepItem key={step.id} step={step} flowRejected={false} />
                        ))}

                        <TimelineItem
                            title={expense.submitterLabel}
                            date={expense.submittedAtLabel ?? expense.createdAtLabel}
                            state={expense.isDraft ? 'current' : 'completed'}
                            status={expense.isDraft ? 'Draft, not submitted' : 'Submitted'}
                        />

                        {expense.approvalSteps.filter((step) => !step.isSuperseded).map((step) => (
                            <ApprovalStepItem
                                key={step.id}
                                step={step}
                                flowRejected={expense.approvalState === 'REJECTED'}
                            />
                        ))}
                    </div>
                </div>
            </div>

            {(dialog === 'APPROVE' || dialog === 'REJECT') && (
                <DecisionDialog
                    action={dialog}
                    amount={expense.amountFormatted}
                    submitter={expense.submitterLabel}
                    loading={approval.loading}
                    error={approval.error}
                    onConfirm={(comment) => submitDecision(dialog, comment)}
                    onClose={closeDialog}
                />
            )}

            {dialog === 'DELETE' && (
                <ConfirmDialog
                    title="Delete Draft"
                    text={`Delete this ${expense.amountFormatted} draft? You can't undo this.`}
                    confirmLabel="Delete draft"
                    busy={saving}
                    onConfirm={deleteDraft}
                    onClose={closeDialog}
                />
            )}

            {dialog === 'WITHDRAW' && (
                <ConfirmDialog
                    title="Withdraw Expense"
                    text="It becomes a draft that you can edit. When you submit it again, it needs every approval again."
                    confirmLabel="Withdraw"
                    busy={saving}
                    onConfirm={withdraw}
                    onClose={closeDialog}
                />
            )}
        </div>
    );
}
