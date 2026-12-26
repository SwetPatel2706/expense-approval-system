import { fetchClient } from './client';
import type { DirectoryUser, Role, Session, UserInvite } from '../types';

export const userApi = {
    getUsers: () => fetchClient<DirectoryUser[]>('/users'),

    updateUser: (id: string, data: { role?: Role; active?: boolean }) =>
        fetchClient<DirectoryUser>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

    getInvites: () => fetchClient<UserInvite[]>('/users/invites'),

    /**
     * Also used to resend: inviting an address again replaces its previous link.
     * `token` is only returned if the server could not email the link itself.
     */
    createInvite: (email: string, role: Role) =>
        fetchClient<{ invite: UserInvite; token?: string }>('/users/invites', {
            method: 'POST',
            body: JSON.stringify({ email, role }),
        }),

    /** Ends the user's other sessions and returns a new one for this device. */
    changePassword: (currentPassword: string, newPassword: string) =>
        fetchClient<Session>('/auth/change-password', {
            method: 'POST',
            body: JSON.stringify({ currentPassword, newPassword }),
        }),

    renameCompany: (name: string) =>
        fetchClient<{ id: string; name: string }>('/company', { method: 'PATCH', body: JSON.stringify({ name }) }),

    cancelInvite: (id: string) => fetchClient<void>(`/users/invites/${id}`, { method: 'DELETE' }),
};
