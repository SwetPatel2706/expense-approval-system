import { fetchClient } from './client';
import type { DirectoryUser, Role, UserInvite } from '../types';

export const userApi = {
    getUsers: () => fetchClient<DirectoryUser[]>('/users'),

    updateUser: (id: string, data: { role?: Role; active?: boolean }) =>
        fetchClient<DirectoryUser>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

    getInvites: () => fetchClient<UserInvite[]>('/users/invites'),

    /** Also used to resend: inviting an address again replaces its previous link. */
    createInvite: (email: string, role: Role) =>
        fetchClient<{ invite: UserInvite; token: string }>('/users/invites', {
            method: 'POST',
            body: JSON.stringify({ email, role }),
        }),

    renameCompany: (name: string) =>
        fetchClient<{ id: string; name: string }>('/company', { method: 'PATCH', body: JSON.stringify({ name }) }),

    cancelInvite: (id: string) => fetchClient<void>(`/users/invites/${id}`, { method: 'DELETE' }),
};
