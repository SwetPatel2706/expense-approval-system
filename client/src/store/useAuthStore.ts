import { create } from 'zustand';
import type { User } from '../types';

interface AuthState {
    user: User | null;
    token: string | null;
    /** Derived from !!user — user object is the authoritative source of auth state, not token. */
    isAuthenticated: boolean;
    login: (user: User, token: string) => void;
    logout: () => void;
}

/**
 * Demo credentials for reference (seeded in the database):
 *   employee@example.com / password123
 *   manager@example.com  / password123
 *   admin@example.com    / password123
 */
export const DEMO_CREDENTIALS = [
    { email: 'employee@example.com', role: 'EMPLOYEE' },
    { email: 'manager@example.com', role: 'MANAGER' },
    { email: 'admin@example.com', role: 'ADMIN' },
] as const;

/**
 * In-memory auth store — no persistence.
 *
 * Stores the real JWT received from POST /auth/login.
 * Refreshing the browser clears state → user is logged out. This is intentional.
 */
export const useAuthStore = create<AuthState>()((set) => ({
    user: null,
    token: null,
    isAuthenticated: false,

    login: (user: User, token: string) => {
        set({
            user,
            token,
            isAuthenticated: true,
        });
    },

    logout: () => {
        set({ user: null, token: null, isAuthenticated: false });
    },
}));
