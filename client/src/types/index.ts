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
    approvalSteps?: ApprovalStep[];
    user?: Person;
}

export interface ApprovalStep {
    id: string;
    expenseId: string;
    stepOrder: number;
    approverRole: 'MANAGER' | 'ADMIN';
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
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
