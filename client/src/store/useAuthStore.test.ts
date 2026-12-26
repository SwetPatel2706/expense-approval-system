import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '../types';

const user: User = { id: 'u1', email: 'emma@example.com', role: 'EMPLOYEE', companyId: 'c1', companyName: 'Acme' };
const TOKEN_KEY = 'nexus.token';

const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

let storage: Map<string, string>;
const fetchMock = vi.fn<typeof fetch>();

/** Loads fresh copies of the modules, like a page load would. */
async function loadPage() {
    vi.resetModules();
    const { useAuthStore } = await import('./useAuthStore');
    const { fetchClient } = await import('../api/client');
    return { store: useAuthStore, fetchClient };
}

beforeEach(() => {
    storage = new Map();
    vi.stubGlobal('sessionStorage', {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
    });
    vi.stubGlobal('fetch', fetchMock.mockReset());
});

describe('session', () => {
    it('survives a reload', async () => {
        (await loadPage()).store.getState().login(user, 'token-1');

        const { store } = await loadPage();
        expect(store.getState()).toMatchObject({ isRestoring: true, isAuthenticated: false });

        fetchMock.mockResolvedValue(json(200, { ...user, role: 'MANAGER' }));
        await store.getState().restoreSession();
        expect(store.getState()).toMatchObject({ isRestoring: false, isAuthenticated: true });
        // The role comes from the server, not from the earlier page load
        expect(store.getState().user?.role).toBe('MANAGER');
    });

    it('is dropped when the server rejects the saved token', async () => {
        storage.set(TOKEN_KEY, 'expired');
        const { store } = await loadPage();
        fetchMock.mockResolvedValue(json(401, { errorCode: 'AUTH_INVALID_TOKEN', message: 'Token has expired' }));
        await store.getState().restoreSession();
        expect(store.getState()).toMatchObject({ isRestoring: false, isAuthenticated: false });
        expect(storage.has(TOKEN_KEY)).toBe(false);
    });

    it('keeps the saved token when the server is unreachable', async () => {
        storage.set(TOKEN_KEY, 'token-1');
        const { store } = await loadPage();
        fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
        await store.getState().restoreSession();
        expect(store.getState()).toMatchObject({ isRestoring: false, isAuthenticated: false });
        expect(storage.get(TOKEN_KEY)).toBe('token-1');
    });
});

describe('fetchClient', () => {
    it('sends only the bearer token as identity', async () => {
        const { store, fetchClient } = await loadPage();
        store.getState().login(user, 'token-1');
        fetchMock.mockResolvedValue(json(200, []));
        await fetchClient('/expenses');

        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe('/api/expenses');
        expect(Object.fromEntries(new Headers(init?.headers))).toEqual({ authorization: 'Bearer token-1' });
    });

    it('signs the user out on a 401', async () => {
        const { store, fetchClient } = await loadPage();
        store.getState().login(user, 'token-1');
        fetchMock.mockResolvedValue(json(401, { message: 'Token has expired' }));
        await expect(fetchClient('/expenses')).rejects.toMatchObject({ status: 401 });
        expect(store.getState().isAuthenticated).toBe(false);
    });

    it('surfaces the validation message from the server', async () => {
        const { fetchClient } = await loadPage();
        fetchMock.mockResolvedValue(
            json(400, { message: 'Validation failed', details: [{ field: 'amount', message: 'Amount is too large' }] }),
        );
        await expect(fetchClient('/expenses')).rejects.toMatchObject({ message: 'Amount is too large' });
    });
});
