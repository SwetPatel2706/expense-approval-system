// ─────────────────────────────────────────────────────────────────
// Domain types — single source of truth for all API shapes.
// ─────────────────────────────────────────────────────────────────

export type Role = 'EMPLOYEE' | 'MANAGER' | 'ADMIN';
export type ExpenseStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ApprovalState = 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'REJECTED';

/** A person as embedded in expenses and approval actions. */
export interface Person {
    id: string;
    email: string;
    firstName?: string | null;
    lastName?: string | null;
    role: Role;
}

/** The signed-in user. */
export interface User extends Person {
    companyId: string;
    companyName: string;
}

/** Response of every endpoint that signs someone in. */
export interface Session {
    token: string;
    user: User;
}

/** Raw DTO as returned by the backend. Do NOT pass to UI components directly — use adapter. */
export interface Expense {
    id: string;
    /** Prisma Decimal serialises as a string. */
    amount: number | string;
    currency: string;
    category: string;
    status: ExpenseStatus;
    approvalState: ApprovalState;
    activeStepOrder: number | null;
    userId: string;
    companyId: string;
    createdAt: string;
    submittedAt: string | null;
    approvalSteps?: ApprovalStep[];
    user?: Person;
}

/** What the signed-in user may do with an expense right now, decided by the server. */
export interface ExpensePermissions {
    canEdit: boolean;
    canWithdraw: boolean;
    canDecide: boolean;
}

export interface ExpenseDetail extends Expense {
    permissions: ExpensePermissions;
}

/** One page of a list. Pass `nextCursor` to get the next one; null means there is none. */
export interface Page<T> {
    items: T[];
    nextCursor: string | null;
}

export interface ExpenseSummary {
    counts: Record<ApprovalState, number>;
    submittedTotals: { currency: string; amount: string }[];
    awaitingMyDecision: number;
}

export interface ApprovalStep {
    id: string;
    expenseId: string;
    /** 1 for the first submission, +1 each time a withdrawn expense is resubmitted */
    round: number;
    stepOrder: number;
    approverRole: 'MANAGER' | 'ADMIN';
    status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SKIPPED';
    /** Set when the submission this step belongs to was withdrawn */
    deletedAt: string | null;
    actions: ApprovalAction[];
}

export interface ApprovalAction {
    id: string;
    stepId: string;
    actorUserId: string;
    action: 'APPROVE' | 'REJECT';
    comment?: string | null;
    createdAt: string;
    actor?: Person;
}

/** A colleague as shown in user management. */
export interface DirectoryUser extends Person {
    active: boolean;
    createdAt: string;
}

export interface UserInvite {
    id: string;
    email: string;
    role: Role;
    expiresAt: string;
    createdAt: string;
}
