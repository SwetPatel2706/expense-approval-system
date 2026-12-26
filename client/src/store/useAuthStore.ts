import { create } from 'zustand';
import { ApiError } from '../api/http';
import { authApi } from '../api/auth.api';
import type { User } from '../types';

const TOKEN_KEY = 'nexus.token';

interface AuthState {
    user: User | null;
    token: string | null;
    isAuthenticated: boolean;
    /** True until a token saved by an earlier page load has been checked. */
    isRestoring: boolean;
    login: (user: User, token: string) => void;
    logout: () => void;
    setCompanyName: (companyName: string) => void;
    restoreSession: () => Promise<void>;
}

/**
 * Auth state. The token is kept in sessionStorage so that a page reload does not
 * sign the user out; closing the tab does. On load, the server confirms the
 * token and supplies the current user, so a stale role is never trusted.
 */
export const useAuthStore = create<AuthState>()((set, get) => ({
    user: null,
    token: null,
    isAuthenticated: false,
    isRestoring: sessionStorage.getItem(TOKEN_KEY) !== null,

    login: (user, token) => {
        sessionStorage.setItem(TOKEN_KEY, token);
        set({ user, token, isAuthenticated: true, isRestoring: false });
    },

    logout: () => {
        sessionStorage.removeItem(TOKEN_KEY);
        set({ user: null, token: null, isAuthenticated: false, isRestoring: false });
    },

    setCompanyName: (companyName) => set(({ user }) => ({ user: user && { ...user, companyName } })),

    restoreSession: async () => {
        const token = sessionStorage.getItem(TOKEN_KEY);
        if (!token) {
            set({ isRestoring: false });
            return;
        }

        try {
            const user = await authApi.getCurrentUser(token);
            get().login(user, token);
        } catch (err) {
            // Keep the token if the server was merely unreachable, so a reload can retry.
            if (err instanceof ApiError && err.status === 401) sessionStorage.removeItem(TOKEN_KEY);
            set({ isRestoring: false });
        }
    },
}));
