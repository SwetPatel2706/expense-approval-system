import { describe, expect, it } from 'vitest';
import type { Expense } from '../types';
import { toExpenseViewModel } from './expense.adapter';
import { formatMoney, sumByCurrency } from './money';
import { getDisplayName, getInitials, splitFullName } from './person';

const expense: Expense = {
    id: 'e1',
    amount: '1500.5',
    currency: 'USD',
    category: 'Travel',
    status: 'PENDING',
    approvalState: 'IN_REVIEW',
    activeStepOrder: 1,
    userId: 'u1',
    companyId: 'c1',
    createdAt: '2026-01-02T00:00:00.000Z',
    user: { id: 'u1', email: 'emma@example.com', firstName: 'Emma', lastName: 'Employee', role: 'EMPLOYEE' },
    approvalSteps: [
        { id: 's1', expenseId: 'e1', stepOrder: 1, approverRole: 'MANAGER', status: 'PENDING', actions: [] },
        { id: 's2', expenseId: 'e1', stepOrder: 2, approverRole: 'ADMIN', status: 'PENDING', actions: [] },
    ],
};

describe('toExpenseViewModel', () => {
    it('formats the amount and names the submitter', () => {
        const vm = toExpenseViewModel(expense);
        expect(vm.amountFormatted).toBe('$1,500.50');
        expect(vm.submitterLabel).toBe('Emma Employee');
        expect(vm.submitterInitials).toBe('EE');
    });

    it('marks only the step under review as active', () => {
        const isActive = (e: Expense) => toExpenseViewModel(e).approvalSteps.map((s) => s.isActive);
        expect(isActive(expense)).toEqual([true, false]);
        expect(isActive({ ...expense, approvalState: 'REJECTED', activeStepOrder: null })).toEqual([false, false]);
    });
});

describe('money', () => {
    it('does not throw on an invalid currency code', () => {
        expect(formatMoney(5, '$$')).toBe('$$ 5.00');
    });

    it('never adds different currencies together', () => {
        const totals = sumByCurrency([
            { amountRaw: 10, currency: 'USD' },
            { amountRaw: 4500, currency: 'INR' },
            { amountRaw: 5.5, currency: 'USD' },
        ]);
        expect(totals).toEqual(['₹4,500.00', '$15.50']);
        expect(sumByCurrency([])).toEqual([]);
    });
});

describe('person', () => {
    it('falls back to the email when no name is set', () => {
        expect(getDisplayName({ email: 'jo.doe@example.com' })).toBe('jo.doe');
        expect(getInitials({ email: 'jo.doe@example.com' })).toBe('JD');
        expect(getInitials({ email: 'x@example.com' })).toBe('X');
    });

    it('splits full names', () => {
        expect(splitFullName('  Ada  Mary Lovelace ')).toEqual({ firstName: 'Ada', lastName: 'Mary Lovelace' });
        expect(splitFullName('Ada')).toEqual({ firstName: 'Ada', lastName: '' });
    });
});
