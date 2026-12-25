import { publicFetch } from './http';
import type { Session, User } from '../types';

export interface RegisterPayload {
    companyName?: string;
    firstName: string;
    lastName?: string;
    email: string;
    /** Left out when the server confirms the email address first */
    password?: string;
}

export interface AcceptInvitePayload {
    token: string;
    firstName: string;
    lastName?: string;
    password: string;
}

interface EmailSent {
    emailSent: true;
}

const post = <T = Session>(endpoint: string, body: unknown) =>
    publicFetch<T>(endpoint, { method: 'POST', body: JSON.stringify(body) });

export const authApi = {
    login: (email: string, password: string) => post('/auth/login', { email, password }),

    /** Which sign-in features the server supports. */
    getOptions: () => publicFetch<{ emailEnabled: boolean }>('/auth/options'),

    /**
     * Creates a new company with this person as its admin, or, if the server
     * sends email, has a link sent to them that does.
     */
    register: (data: RegisterPayload) => post<Session | EmailSent>('/auth/register', data),

    completeRegistration: (token: string, password: string) =>
        post('/auth/complete-registration', { token, password }),

    forgotPassword: (email: string) => post<EmailSent>('/auth/forgot-password', { email }),

    resetPassword: (token: string, password: string) =>
        post<void>('/auth/reset-password', { token, password }),

    acceptInvite: (data: AcceptInvitePayload) => post('/auth/accept-invite', data),

    getCurrentUser: (token: string) =>
        publicFetch<User>('/auth/me', { headers: { Authorization: `Bearer ${token}` } }),
};
