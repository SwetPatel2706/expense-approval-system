import type { Expense, ApprovalStep, ApprovalAction, ExpenseStatus, ApprovalState } from '../types';
import { formatMoney } from './money';
import { getDisplayName, getInitials } from './person';

// ─────────────────────────────────────────────────────────────────
// View Models — the ONLY shapes consumed by UI components.
// Pages must never access raw Expense DTO fields directly.
// ─────────────────────────────────────────────────────────────────

export interface ApprovalActionViewModel {
    id: string;
    action: 'APPROVE' | 'REJECT';
    comment: string | undefined;
    /** Who approved or rejected, e.g. "Mark Manager" */
    actorLabel: string;
    createdAtLabel: string;
}

export interface ApprovalStepViewModel {
    id: string;
    stepOrder: number;
    approverRole: 'MANAGER' | 'ADMIN';
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    /** The step the expense is waiting on right now */
    isActive: boolean;
    actions: ApprovalActionViewModel[];
}

export interface ExpenseViewModel {
    id: string;
    /** Pre-formatted with Intl.NumberFormat, e.g. "$1,500.00" */
    amountFormatted: string;
    /** Raw numeric value for arithmetic (e.g. dashboard totals) */
    amountRaw: number;
    currency: string;
    category: string;
    status: ExpenseStatus;
    approvalState: ApprovalState;
    ownerId: string;
    /** Submitter's name, or email if no name is set */
    submitterLabel: string;
    /** For avatar initials */
    submitterInitials: string;
    createdAtLabel: string;
    createdAtIso: string;
    /** Convenience flag: approvalState === 'DRAFT' */
    isDraft: boolean;
    approvalSteps: ApprovalStepViewModel[];
}

// ─────────────────────────────────────────────────────────────────
// Mapping helpers
// ─────────────────────────────────────────────────────────────────

function toApprovalActionViewModel(dto: ApprovalAction): ApprovalActionViewModel {
    return {
        id: dto.id,
        action: dto.action,
        comment: dto.comment ?? undefined,
        actorLabel: dto.actor ? getDisplayName(dto.actor) : 'Unknown user',
        createdAtLabel: new Date(dto.createdAt).toLocaleDateString(),
    };
}

function toApprovalStepViewModel(dto: ApprovalStep, expense: Expense): ApprovalStepViewModel {
    return {
        id: dto.id,
        stepOrder: dto.stepOrder,
        approverRole: dto.approverRole,
        status: dto.status,
        isActive: expense.approvalState === 'IN_REVIEW' && expense.activeStepOrder === dto.stepOrder,
        actions: dto.actions.map(toApprovalActionViewModel),
    };
}

export function toExpenseViewModel(dto: Expense): ExpenseViewModel {
    const amountRaw = Number(dto.amount);

    return {
        id: dto.id,
        amountFormatted: formatMoney(amountRaw, dto.currency),
        amountRaw,
        currency: dto.currency,
        category: dto.category,
        status: dto.status,
        approvalState: dto.approvalState,
        ownerId: dto.userId,
        submitterLabel: dto.user ? getDisplayName(dto.user) : 'Unknown user',
        submitterInitials: dto.user ? getInitials(dto.user) : '?',
        createdAtLabel: new Date(dto.createdAt).toLocaleDateString(),
        createdAtIso: dto.createdAt,
        isDraft: dto.approvalState === 'DRAFT',
        approvalSteps: (dto.approvalSteps ?? []).map((step) => toApprovalStepViewModel(step, dto)),
    };
}

export function toExpenseViewModelList(dtos: Expense[]): ExpenseViewModel[] {
    return dtos.map(toExpenseViewModel);
}
