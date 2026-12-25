import type { Expense, ExpenseDetail, ExpensePermissions, ApprovalStep, ApprovalAction, ApprovalState, Page } from '../types';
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
    status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SKIPPED';
    /** True for steps of an earlier submission that was withdrawn */
    isSuperseded: boolean;
    /** The step the expense is waiting on right now */
    isActive: boolean;
    actions: ApprovalActionViewModel[];
}

export interface ExpenseViewModel {
    id: string;
    /** Pre-formatted with Intl.NumberFormat, e.g. "$1,500.00" */
    amountFormatted: string;
    /** Raw numeric value, for the edit form */
    amountRaw: number;
    currency: string;
    category: string;
    approvalState: ApprovalState;
    ownerId: string;
    /** Submitter's name, or email if no name is set */
    submitterLabel: string;
    /** For avatar initials */
    submitterInitials: string;
    createdAtLabel: string;
    /** Null while the expense is a draft */
    submittedAtLabel: string | null;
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
        isSuperseded: dto.deletedAt !== null,
        isActive: dto.deletedAt === null && expense.approvalState === 'IN_REVIEW' && expense.activeStepOrder === dto.stepOrder,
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
        approvalState: dto.approvalState,
        ownerId: dto.userId,
        submitterLabel: dto.user ? getDisplayName(dto.user) : 'Unknown user',
        submitterInitials: dto.user ? getInitials(dto.user) : '?',
        createdAtLabel: new Date(dto.createdAt).toLocaleDateString(),
        submittedAtLabel: dto.submittedAt ? new Date(dto.submittedAt).toLocaleDateString() : null,
        isDraft: dto.approvalState === 'DRAFT',
        // Steps of a withdrawn submission matter only if someone acted on them
        approvalSteps: (dto.approvalSteps ?? [])
            .filter((step) => step.deletedAt === null || step.actions.length > 0)
            .map((step) => toApprovalStepViewModel(step, dto)),
    };
}

export interface ExpenseDetailViewModel extends ExpenseViewModel {
    permissions: ExpensePermissions;
}

export function toExpenseDetailViewModel(dto: ExpenseDetail): ExpenseDetailViewModel {
    return { ...toExpenseViewModel(dto), permissions: dto.permissions };
}

export function toExpensePage(page: Page<Expense>): Page<ExpenseViewModel> {
    return { ...page, items: page.items.map(toExpenseViewModel) };
}
