import { useState } from 'react';
import { getErrorMessage } from '../api/http';
import { userApi } from '../api/user.api';
import { getDisplayName, getInitials, ROLE_LABELS } from '../adapters/person';
import { ErrorState } from '../components/ErrorState';
import { InlineError } from '../components/InlineError';
import { Loader } from '../components/Loader';
import { useAsyncData } from '../hooks/useAsyncData';
import { useAuthStore } from '../store/useAuthStore';
import { useToastStore } from '../store/useToastStore';
import type { DirectoryUser, Role, UserInvite } from '../types';
import './AdminInviteUsersPage.css';

const ROLES = Object.keys(ROLE_LABELS) as Role[];

const loadDirectory = async () => {
    const [users, invites] = await Promise.all([userApi.getUsers(), userApi.getInvites()]);
    return { users, invites };
};

export default function AdminInviteUsersPage() {
    const currentUserId = useAuthStore((s) => s.user?.id);
    const addToast = useToastStore((s) => s.addToast);
    const { data, error, reload } = useAsyncData(loadDirectory);

    const savedCompanyName = useAuthStore((s) => s.user?.companyName ?? '');
    const setSavedCompanyName = useAuthStore((s) => s.setCompanyName);
    const [companyName, setCompanyName] = useState(savedCompanyName);
    const [email, setEmail] = useState('');
    const [role, setRole] = useState<Role>('EMPLOYEE');
    const [inviteLink, setInviteLink] = useState<{ email: string; url: string } | null>(null);
    const [busy, setBusy] = useState(false);

    if (!data) return error ? <ErrorState message={error} onRetry={reload} /> : <Loader />;

    /** Runs one change at a time, then refreshes the directory. */
    const run = async (change: () => Promise<void>) => {
        setBusy(true);
        try {
            await change();
        } catch (err) {
            addToast(getErrorMessage(err, 'Something went wrong'), 'error');
        }
        await reload();
        setBusy(false);
    };

    const sendInvite = (toEmail: string, toRole: Role) =>
        run(async () => {
            const { invite, token } = await userApi.createInvite(toEmail, toRole);
            if (token) {
                setInviteLink({
                    email: invite.email,
                    url: `${window.location.origin}/accept-invite#${token}`,
                });
            } else {
                addToast(`Invitation sent to ${invite.email}`, 'success');
            }
            setEmail('');
        });

    const cancelInvite = (invite: UserInvite) =>
        run(async () => {
            await userApi.cancelInvite(invite.id);
            if (inviteLink?.email === invite.email) setInviteLink(null);
            addToast('Invitation cancelled', 'success');
        });

    const renameCompany = () =>
        run(async () => {
            const { name } = await userApi.renameCompany(companyName);
            setSavedCompanyName(name);
            setCompanyName(name);
            addToast('Company name saved', 'success');
        });

    const updateUser = (user: DirectoryUser, change: { role?: Role; active?: boolean }) =>
        run(async () => {
            await userApi.updateUser(user.id, change);
            addToast(`${getDisplayName(user)} updated`, 'success');
        });

    const copyLink = async () => {
        if (!inviteLink) return;
        try {
            await navigator.clipboard.writeText(inviteLink.url);
            addToast('Link copied', 'success');
        } catch {
            addToast('Could not copy. Select the link and copy it manually.', 'error');
        }
    };

    return (
        <div className="admin-invite-page">
            <header className="page-heading">
                <h2>User Management</h2>
                <p>Invite people to your company and manage their access</p>
            </header>

            {error && <InlineError message={`Could not refresh: ${error}`} onRetry={reload} />}

            <section className="admin-card">
                <form
                    className="admin-invite-form"
                    onSubmit={(e) => {
                        e.preventDefault();
                        void renameCompany();
                    }}
                >
                    <label htmlFor="company-name" className="admin-label">Company name</label>
                    <div className="admin-invite-link-row">
                        <input
                            id="company-name"
                            className="admin-input"
                            value={companyName}
                            onChange={(e) => setCompanyName(e.target.value)}
                            maxLength={100}
                            required
                        />
                        <button
                            type="submit"
                            className="btn btn--secondary"
                            disabled={busy || !companyName.trim() || companyName.trim() === savedCompanyName}
                        >
                            Save
                        </button>
                    </div>
                </form>
            </section>

            <section className="admin-card">
                <div className="admin-card-header">
                    <h3 className="admin-card-title">
                        <span className="material-symbols-outlined admin-card-title-icon" aria-hidden="true">person_add</span>
                        Invite a user
                    </h3>
                </div>

                <form
                    className="admin-invite-form"
                    onSubmit={(e) => {
                        e.preventDefault();
                        void sendInvite(email, role);
                    }}
                >
                    <div className="admin-invite-grid">
                        <div className="admin-field">
                            <label htmlFor="invite-email" className="admin-label">Email Address</label>
                            <input
                                id="invite-email"
                                type="email"
                                className="admin-input"
                                placeholder="name@company.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                            />
                        </div>

                        <div className="admin-field">
                            <label htmlFor="invite-role" className="admin-label">Role</label>
                            <div className="admin-select-wrapper">
                                <select
                                    id="invite-role"
                                    className="admin-select"
                                    value={role}
                                    onChange={(e) => setRole(e.target.value as Role)}
                                >
                                    {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                                </select>
                                <span className="material-symbols-outlined admin-select-icon" aria-hidden="true">expand_more</span>
                            </div>
                        </div>

                        <div className="admin-field admin-field--full admin-invite-submit-row">
                            <span className="admin-invite-note">
                                The invitation link works once and expires after 7 days.
                            </span>
                            <button type="submit" className="btn btn--primary" disabled={busy}>
                                Invite
                            </button>
                        </div>
                    </div>

                    {inviteLink && (
                        <div className="admin-invite-link" role="status">
                            <label htmlFor="invite-link" className="admin-label">
                                Send this link to {inviteLink.email}. It is only shown now.
                            </label>
                            <div className="admin-invite-link-row">
                                <input
                                    id="invite-link"
                                    className="admin-input"
                                    readOnly
                                    value={inviteLink.url}
                                    onFocus={(e) => e.target.select()}
                                />
                                <button type="button" className="btn btn--secondary" onClick={copyLink}>
                                    Copy link
                                </button>
                            </div>
                        </div>
                    )}
                </form>
            </section>

            {data.invites.length > 0 && (
                <section className="admin-card admin-table-card">
                    <div className="admin-table-header">
                        <h3 className="admin-card-title">Pending invitations ({data.invites.length})</h3>
                    </div>
                    <div className="admin-table-scroll">
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th className="admin-th">Email</th>
                                    <th className="admin-th">Role</th>
                                    <th className="admin-th">Expires</th>
                                    <th className="admin-th admin-th--right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.invites.map((invite) => (
                                    <tr key={invite.id} className="admin-tr">
                                        <td className="admin-td">{invite.email}</td>
                                        <td className="admin-td admin-td--muted">{ROLE_LABELS[invite.role]}</td>
                                        <td className="admin-td admin-td--muted">
                                            {new Date(invite.expiresAt) < new Date()
                                                ? 'Expired'
                                                : new Date(invite.expiresAt).toLocaleDateString()}
                                        </td>
                                        <td className="admin-td admin-td--right">
                                            <div className="admin-row-actions">
                                                <button
                                                    type="button"
                                                    className="admin-action-link"
                                                    disabled={busy}
                                                    onClick={() => sendInvite(invite.email, invite.role)}
                                                >
                                                    Send again
                                                </button>
                                                <button
                                                    type="button"
                                                    className="admin-action-link"
                                                    disabled={busy}
                                                    onClick={() => cancelInvite(invite)}
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}

            <section className="admin-card admin-table-card">
                <div className="admin-table-header">
                    <h3 className="admin-card-title">Users ({data.users.length})</h3>
                </div>
                <div className="admin-table-scroll">
                    <table className="admin-table">
                        <thead>
                            <tr>
                                <th className="admin-th">User</th>
                                <th className="admin-th">Role</th>
                                <th className="admin-th">Status</th>
                                <th className="admin-th admin-th--right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.users.map((user) => {
                                const status = user.active ? 'active' : 'inactive';
                                const isSelf = user.id === currentUserId;
                                return (
                                    <tr key={user.id} className="admin-tr">
                                        <td className="admin-td">
                                            <div className="admin-user-cell">
                                                <div className={`admin-user-avatar admin-user-avatar--${status}`}>
                                                    {getInitials(user)}
                                                </div>
                                                <div>
                                                    <p className="admin-user-name">
                                                        {getDisplayName(user)}{isSelf && ' (you)'}
                                                    </p>
                                                    <p className="admin-user-email">{user.email}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="admin-td">
                                            <div className="admin-select-wrapper">
                                                <select
                                                    className="admin-select admin-select--sm"
                                                    aria-label={`Role of ${getDisplayName(user)}`}
                                                    value={user.role}
                                                    disabled={busy || isSelf || !user.active}
                                                    onChange={(e) => updateUser(user, { role: e.target.value as Role })}
                                                >
                                                    {ROLES.map((r) => (
                                                        <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                                                    ))}
                                                </select>
                                                <span className="material-symbols-outlined admin-select-icon" aria-hidden="true">
                                                    expand_more
                                                </span>
                                            </div>
                                        </td>
                                        <td className="admin-td">
                                            <span className={`admin-status-badge admin-status-badge--${status}`}>
                                                <span className="material-symbols-outlined admin-status-icon" aria-hidden="true">
                                                    {user.active ? 'check_circle' : 'cancel'}
                                                </span>
                                                {user.active ? 'Active' : 'Deactivated'}
                                            </span>
                                        </td>
                                        <td className="admin-td admin-td--right">
                                            {!isSelf && (
                                                <button
                                                    type="button"
                                                    className="admin-action-link"
                                                    disabled={busy}
                                                    onClick={() => updateUser(user, { active: !user.active })}
                                                >
                                                    {user.active ? 'Deactivate' : 'Reactivate'}
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}
