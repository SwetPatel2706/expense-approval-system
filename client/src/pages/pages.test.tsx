import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { useAuthStore } from '../store/useAuthStore';
import { makeExpense, mockApi, renderPage, signInAs } from '../test/render-page';
import ApprovalsPage from './ApprovalsPage';
import ExpenseDetailPage from './ExpenseDetailPage';
import ExpenseFormPage from './ExpenseFormPage';
import ExpensesPage from './ExpensesPage';
import RegisterPage from './RegisterPage';

const last = <T,>(items: T[]): T => items[items.length - 1];

beforeEach(() => signInAs('MANAGER'));
afterEach(() => {
    cleanup();
    useAuthStore.getState().logout();
    vi.unstubAllGlobals();
});

describe('expense details', () => {
    const renderDetails = () => renderPage(<ExpenseDetailPage />, '/expenses/e1', '/expenses/:id');
    const button = (name: string) => screen.queryByRole('button', { name });

    it('offers only what the server allows', async () => {
        mockApi({ 'GET /expenses/e1': () => ({ body: makeExpense() }) });
        renderDetails();
        await screen.findByText('$120.50');
        for (const name of ['Approve', 'Reject', 'Withdraw', 'Submit for approval', 'Delete']) {
            expect(button(name)).toBeNull();
        }
    });

    it('needs a reason to reject, then shows the outcome', async () => {
        let expense = makeExpense({
            permissions: { canEdit: false, canWithdraw: false, canDecide: true },
            approvalSteps: [
                {
                    id: 's1', expenseId: 'e1', round: 1, stepOrder: 1, approverRole: 'MANAGER',
                    status: 'PENDING', deletedAt: null, actions: [],
                },
            ],
        });
        const sent: unknown[] = [];
        mockApi({
            'GET /expenses/e1': () => ({ body: expense }),
            'POST /approvals/e1/act': ({ body }) => {
                sent.push(body);
                expense = makeExpense({ approvalState: 'REJECTED', status: 'REJECTED' });
                return { body: expense };
            },
        });
        renderDetails();
        await userEvent.click(await screen.findByRole('button', { name: 'Reject' }));
        const confirm = screen.getByRole<HTMLButtonElement>('button', { name: 'Confirm Rejection' });
        expect(confirm.disabled).toBe(true);
        await userEvent.type(screen.getByLabelText('Rejection reason'), 'No receipt');
        await userEvent.click(confirm);

        await waitFor(() => expect(button('Reject')).toBeNull());
        expect(sent).toEqual([{ stepId: 's1', action: 'REJECT', comment: 'No receipt' }]);
    });

    it('says so when the page could not be refreshed', async () => {
        let online = true;
        mockApi({
            'GET /expenses/e1': () =>
                online
                    ? { body: makeExpense({ permissions: { canEdit: false, canWithdraw: true, canDecide: false } }) }
                    : { status: 500, body: { message: 'Something went wrong' } },
            'POST /expenses/e1/withdraw': () => {
                online = false;
                return { body: makeExpense() };
            },
        });
        renderDetails();
        await userEvent.click(await screen.findByRole('button', { name: 'Withdraw' }));
        await userEvent.click(last(screen.getAllByRole('button', { name: 'Withdraw' })));
        expect((await screen.findByRole('alert')).textContent).toContain('Could not refresh');
        expect(screen.getByText('$120.50')).toBeTruthy();
    });
});

describe('lists', () => {
    it('load page by page and start over with another filter', async () => {
        const calls = mockApi({
            'GET /expenses': ({ query }) => {
                if (query.get('state')) return { body: { items: [], nextCursor: null } };
                return query.get('cursor')
                    ? { body: { items: [makeExpense({ id: 'e2', category: 'Meals' })], nextCursor: null } }
                    : { body: { items: [makeExpense()], nextCursor: 'next' } };
            },
        });
        renderPage(<ExpensesPage />);
        await screen.findByText('Travel');
        await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
        await screen.findByText('Meals');
        expect(screen.getByText('Travel')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();

        await userEvent.click(screen.getByRole('button', { name: 'Approved' }));
        await screen.findByText('No approved expenses');
        expect(calls).toEqual(['GET /expenses', 'GET /expenses?cursor=next', 'GET /expenses?state=APPROVED']);
    });

    it('show the right filter when an earlier action finishes late', async () => {
        signInAs('EMPLOYEE');
        let finishSubmit = () => {};
        const draft = makeExpense({ approvalState: 'DRAFT', userId: 'me', submittedAt: null });
        mockApi({
            'GET /expenses': ({ query }) => ({
                body: { items: query.get('state') ? [] : [draft], nextCursor: null },
            }),
            'POST /expenses/e1/submit': async () => {
                await new Promise<void>((resolve) => (finishSubmit = resolve));
                return { body: draft };
            },
        });
        renderPage(<ExpensesPage />);
        await userEvent.click(await screen.findByRole('button', { name: 'Submit for approval' }));
        await userEvent.click(screen.getByRole('button', { name: 'Approved' }));
        finishSubmit();
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(await screen.findByText('No approved expenses')).toBeTruthy();
    });

    it('search pending approvals on the server, once typing stops', async () => {
        const calls = mockApi({
            'GET /approvals/pending': ({ query }) => ({
                body: { items: query.get('q') ? [] : [makeExpense()], nextCursor: null },
            }),
        });
        renderPage(<ApprovalsPage />);
        await screen.findByText('Emma Employee');
        await userEvent.type(screen.getByRole('searchbox'), 'meals');
        await screen.findByText(/match "meals"/);
        expect(calls).toEqual(['GET /approvals/pending', 'GET /approvals/pending?q=meals']);
    });
});

describe('expense form', () => {
    it('refuses decimals that the currency does not have', async () => {
        mockApi({});
        renderPage(<ExpenseFormPage />, '/expenses/new');
        await userEvent.type(screen.getByLabelText(/amount/i), '10.55');
        await userEvent.selectOptions(screen.getByLabelText(/currency/i), 'JPY');
        await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
        expect(await screen.findByText("JPY amounts can't have decimals")).toBeTruthy();
    });
});

describe('sign-up', () => {
    const fillIn = async () => {
        await userEvent.type(await screen.findByLabelText('Full Name'), 'Ada Lovelace');
        await userEvent.type(screen.getByLabelText('Company Name'), 'Acme');
        await userEvent.type(screen.getByLabelText('Work Email'), 'ada@example.com');
    };

    it('leaves the password for later when the server confirms the address by email', async () => {
        const sent: unknown[] = [];
        mockApi({
            'GET /auth/options': () => ({ body: { emailEnabled: true } }),
            'POST /auth/register': ({ body }) => {
                sent.push(body);
                return { status: 202, body: { emailSent: true } };
            },
        });
        renderPage(<RegisterPage />);
        await fillIn();
        expect(screen.queryByLabelText('Password')).toBeNull();
        await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
        await screen.findByText(/We sent a link to ada@example.com/);
        expect(sent).toEqual([
            { companyName: 'Acme', firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' },
        ]);
    });

    it('signs in right away when the server sends no email', async () => {
        mockApi({
            'GET /auth/options': () => ({ body: { emailEnabled: false } }),
            'POST /auth/register': () => ({
                status: 201,
                body: { token: 't', user: { id: 'u', email: 'ada@example.com', role: 'ADMIN', companyName: 'Acme' } },
            }),
        });
        renderPage(<RegisterPage />);
        await fillIn();
        await userEvent.type(screen.getByLabelText('Password'), 'short');
        await userEvent.click(screen.getByRole('button', { name: 'Create Account' }));
        expect(screen.getByRole('alert').textContent).toContain('at least 8 characters');
        await userEvent.type(screen.getByLabelText('Password'), '-but-longer');
        await userEvent.click(screen.getByRole('button', { name: 'Create Account' }));
        await screen.findByText('Went to the dashboard');
    });
});

it('shows a message instead of a blank page when a component crashes', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Crash = () => {
        throw new Error('oops');
    };
    renderPage(<ErrorBoundary><Crash /></ErrorBoundary>);
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
});
