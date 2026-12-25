import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { useAuthStore } from '../store/useAuthStore';
import type { ExpenseDetail, Role } from '../types';

type Reply = { status?: number; body?: unknown };
type Handler = (request: { query: URLSearchParams; body: unknown }) => Reply | Promise<Reply>;

/** Answers API calls, e.g. { 'GET /expenses': () => ({ body: ... }) }. Other calls fail the test. */
export function mockApi(handlers: Record<string, Handler>) {
    const calls: string[] = [];
    vi.stubGlobal('fetch', async (input: string, init: RequestInit = {}) => {
        const url = new URL(input, 'http://localhost');
        const key = `${init.method ?? 'GET'} ${url.pathname.replace(/^\/api/, '')}`;
        calls.push(key + url.search);
        const handler = handlers[key];
        if (!handler) throw new Error(`Unexpected request: ${key}`);
        const { status = 200, body } = await handler({
            query: url.searchParams,
            body: init.body ? JSON.parse(init.body as string) : undefined,
        });
        return status === 204
            ? new Response(null, { status })
            : new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
    });
    return calls;
}

export function signInAs(role: Role) {
    useAuthStore.getState().login(
        { id: 'me', email: 'me@example.com', role, companyId: 'c1', companyName: 'Acme' },
        'token',
    );
}

/** Renders a page at `path`. Any other address shows "Went to <address>". */
export function renderPage(page: ReactElement, path = '/', pattern = path) {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path={pattern} element={page} />
                <Route path="/dashboard" element={<p>Went to the dashboard</p>} />
                <Route path="*" element={<p>Went elsewhere</p>} />
            </Routes>
        </MemoryRouter>,
    );
}

export const makeExpense = (changes: Partial<ExpenseDetail> = {}): ExpenseDetail => ({
    id: 'e1',
    amount: '120.5',
    currency: 'USD',
    category: 'Travel',
    status: 'PENDING',
    userId: 'u1',
    companyId: 'c1',
    activeStepOrder: 1,
    approvalState: 'IN_REVIEW',
    createdAt: '2026-01-02T00:00:00.000Z',
    submittedAt: '2026-01-02T00:00:00.000Z',
    approvalSteps: [],
    user: { id: 'u1', email: 'emma@example.com', firstName: 'Emma', lastName: 'Employee', role: 'EMPLOYEE' },
    permissions: { canEdit: false, canWithdraw: false, canDecide: false },
    ...changes,
});
