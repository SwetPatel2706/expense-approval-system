import { publicFetch } from './http';
import type { Session, User } from '../types';

export interface RegisterPayload {
    companyName?: string;
    firstName: string;
    lastName?: string;
    email: string;
    password: string;
}

export interface AcceptInvitePayload {
    token: string;
    firstName: string;
    lastName?: string;
    password: string;
}

const post = (endpoint: string, body: unknown) =>
    publicFetch<Session>(endpoint, { method: 'POST', body: JSON.stringify(body) });

export const authApi = {
    login: (email: string, password: string) => post('/auth/login', { email, password }),

    /** Creates a new company with this person as its admin. */
    register: (data: RegisterPayload) => post('/auth/register', data),

    acceptInvite: (data: AcceptInvitePayload) => post('/auth/accept-invite', data),

    getCurrentUser: (token: string) =>
        publicFetch<User>('/auth/me', { headers: { Authorization: `Bearer ${token}` } }),
};
