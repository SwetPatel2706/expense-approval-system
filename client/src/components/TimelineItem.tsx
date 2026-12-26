import { CheckCircle2, XCircle, CircleDot, Circle, CircleSlash } from 'lucide-react';
import clsx from 'clsx';
import type { ApprovalStepViewModel } from '../adapters/expense.adapter';
import { ROLE_LABELS } from '../adapters/person';
import './TimelineItem.css';

export type TimelineState = 'completed' | 'rejected' | 'current' | 'upcoming' | 'skipped';

const TIMELINE_ICONS = {
    completed: CheckCircle2,
    rejected: XCircle,
    current: CircleDot,
    upcoming: Circle,
    skipped: CircleSlash,
};

interface TimelineItemProps {
    title: string;
    status: string;
    state: TimelineState;
    date?: string;
    comment?: string;
}

export function TimelineItem({ title, status, state, date, comment }: TimelineItemProps) {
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
                    <span className="timeline-date">{date}</span>
                </div>
                <div className="timeline-status">{status}</div>
                {comment && <div className="timeline-comment">"{comment}"</div>}
            </div>
        </div>
    );
}

interface ApprovalStepItemProps {
    step: ApprovalStepViewModel;
    /** The expense was rejected, so later steps are no longer needed */
    flowRejected: boolean;
}

/** One approval step, described in words. */
export function ApprovalStepItem({ step, flowRejected }: ApprovalStepItemProps) {
    const action = getLastAction(step);
    const [state, status] = describeStep(step, flowRejected);

    return (
        <TimelineItem
            title={`${ROLE_LABELS[step.approverRole]} approval`}
            state={step.isSuperseded ? 'skipped' : state}
            status={step.isSuperseded ? `${status}, before the expense was withdrawn` : status}
            date={action?.createdAtLabel}
            comment={action?.comment}
        />
    );
}

function getLastAction({ actions }: ApprovalStepViewModel): ApprovalStepViewModel['actions'][number] | undefined {
    return actions[actions.length - 1];
}

function describeStep(step: ApprovalStepViewModel, flowRejected: boolean): [TimelineState, string] {
    const actor = getLastAction(step)?.actorLabel;
    const by = actor ? ` by ${actor}` : '';

    switch (step.status) {
        case 'APPROVED':
            return ['completed', `Approved${by}`];
        case 'REJECTED':
            return ['rejected', `Rejected${by}`];
        case 'SKIPPED':
            return ['skipped', `Skipped, no ${ROLE_LABELS[step.approverRole].toLowerCase()} could review it`];
        case 'PENDING':
            if (step.isActive) return ['current', 'Pending review'];
            return ['upcoming', flowRejected ? 'Not needed' : 'Waiting for earlier approval'];
    }
}
