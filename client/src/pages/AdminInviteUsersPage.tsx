import { useState } from 'react';
import './AdminInviteUsersPage.css';

type UserStatus = 'active' | 'pending' | 'inactive';
type InviteTab = 'individual' | 'bulk';

interface MockUser {
    id: string;
    initials: string;
    name: string;
    email: string;
    department: string;
    role: string;
    status: UserStatus;
}

const MOCK_USERS: MockUser[] = [
    { id: '1', initials: 'MW', name: 'Marcus Webb', email: 'marcus.w@nexus.com', department: 'Engineering', role: 'Manager', status: 'active' },
    { id: '2', initials: 'JL', name: 'Julianne Leclair', email: 'j.leclair@external.io', department: 'Design Ops', role: 'Contractor', status: 'pending' },
    { id: '3', initials: 'ER', name: 'Elena Rodriguez', email: 'e.rodriguez@nexus.com', department: 'Finance', role: 'Admin', status: 'active' },
    { id: '4', initials: 'TH', name: 'Thomas Hiddleston', email: 't.hidd@nexus.com', department: 'Marketing', role: 'Employee', status: 'inactive' },
];

const DEPARTMENTS = ['Product & Engineering', 'Global Sales', 'HR & Operations', 'Finance', 'Marketing'];
const ROLES = ['Employee (Standard Access)', 'Manager (Team Control)', 'Finance Admin', 'System Auditor'];

export default function AdminInviteUsersPage() {
    const [inviteTab, setInviteTab] = useState<InviteTab>('individual');
    const [inviteEmail, setInviteEmail] = useState('');
    const [inviteRole, setInviteRole] = useState(ROLES[0]);
    const [selectedDepts, setSelectedDepts] = useState<string[]>(['Product & Engineering']);
    const [inviteSent, setInviteSent] = useState(false);
    const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
    const [bulkRole, setBulkRole] = useState('');
    const [bulkDept, setBulkDept] = useState('');

    const toggleDept = (dept: string) => {
        setSelectedDepts((prev) =>
            prev.includes(dept) ? prev.filter((d) => d !== dept) : [...prev, dept]
        );
    };

    const toggleUser = (id: string) => {
        setSelectedUsers((prev) =>
            prev.includes(id) ? prev.filter((u) => u !== id) : [...prev, id]
        );
    };

    const toggleAll = () => {
        setSelectedUsers((prev) =>
            prev.length === MOCK_USERS.length ? [] : MOCK_USERS.map((u) => u.id)
        );
    };

    const handleSendInvite = (e: React.FormEvent) => {
        e.preventDefault();
        if (!inviteEmail) return;
        setInviteSent(true);
        setTimeout(() => {
            setInviteSent(false);
            setInviteEmail('');
        }, 3000);
    };

    return (
        <div className="admin-invite-page">
            {/* Page Header */}
            <div className="admin-page-header">
                <div className="admin-page-title-group">
                    <h1 className="admin-page-title">User Management</h1>
                    <p className="admin-page-subtitle">
                        Manage and invite team members to{' '}
                        <span className="admin-page-org">Nexus HQ (ID: NX-7721)</span>
                    </p>
                </div>
                <div className="admin-header-actions">
                    <button className="admin-btn-outlined" id="admin-export-btn">
                        <span className="material-symbols-outlined">download</span>
                        Export List
                    </button>
                </div>
            </div>

            {/* Invite Form Card */}
            <div className="admin-card admin-invite-card">
                <div className="admin-card-header">
                    <h2 className="admin-card-title">
                        <span className="material-symbols-outlined admin-card-title-icon">person_add</span>
                        Invite New Users
                    </h2>
                    <div className="admin-tab-switcher">
                        <button
                            className={`admin-tab-btn ${inviteTab === 'individual' ? 'admin-tab-btn--active' : ''}`}
                            onClick={() => setInviteTab('individual')}
                        >
                            Individual
                        </button>
                        <button
                            className={`admin-tab-btn ${inviteTab === 'bulk' ? 'admin-tab-btn--active' : ''}`}
                            onClick={() => setInviteTab('bulk')}
                        >
                            Bulk CSV
                        </button>
                    </div>
                </div>

                {inviteTab === 'individual' ? (
                    <form className="admin-invite-form" onSubmit={handleSendInvite}>
                        {inviteSent && (
                            <div className="admin-invite-success" role="status">
                                <span className="material-symbols-outlined">check_circle</span>
                                Invitation sent successfully!
                            </div>
                        )}
                        <div className="admin-invite-grid">
                            {/* Email */}
                            <div className="admin-field">
                                <label htmlFor="invite-email" className="admin-label">Email Address</label>
                                <input
                                    id="invite-email"
                                    type="email"
                                    className="admin-input"
                                    placeholder="e.g. sarah.connor@nexus.com"
                                    value={inviteEmail}
                                    onChange={(e) => setInviteEmail(e.target.value)}
                                    required
                                />
                            </div>

                            {/* Role */}
                            <div className="admin-field">
                                <label htmlFor="invite-role" className="admin-label">Access Role</label>
                                <div className="admin-select-wrapper">
                                    <select
                                        id="invite-role"
                                        className="admin-select"
                                        value={inviteRole}
                                        onChange={(e) => setInviteRole(e.target.value)}
                                    >
                                        {ROLES.map((r) => <option key={r}>{r}</option>)}
                                    </select>
                                    <span className="material-symbols-outlined admin-select-icon">expand_more</span>
                                </div>
                            </div>

                            {/* Departments */}
                            <div className="admin-field admin-field--full">
                                <label className="admin-label">Assign to Department</label>
                                <div className="admin-dept-chips">
                                    {DEPARTMENTS.map((dept) => (
                                        <button
                                            key={dept}
                                            type="button"
                                            className={`admin-dept-chip ${selectedDepts.includes(dept) ? 'admin-dept-chip--active' : ''}`}
                                            onClick={() => toggleDept(dept)}
                                        >
                                            {dept}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Submit row */}
                            <div className="admin-field admin-field--full admin-invite-submit-row">
                                <span className="admin-invite-note">
                                    Invitations will be sent immediately upon confirmation.
                                </span>
                                <button
                                    type="submit"
                                    className="admin-btn-primary"
                                    id="invite-send-btn"
                                >
                                    <span className="material-symbols-outlined">send</span>
                                    Send Invite
                                </button>
                            </div>
                        </div>
                    </form>
                ) : (
                    <div className="admin-bulk-csv">
                        <div className="admin-bulk-dropzone">
                            <span className="material-symbols-outlined admin-bulk-icon">upload_file</span>
                            <p className="admin-bulk-text">Drag & drop a CSV file here, or</p>
                            <button type="button" className="admin-btn-outlined" id="admin-browse-btn">Browse File</button>
                            <p className="admin-bulk-hint">Supported format: CSV with columns: name, email, role, department</p>
                        </div>
                    </div>
                )}
            </div>

            {/* Bulk Management Bar */}
            <div className="admin-card admin-bulk-bar">
                <div className="admin-bulk-bar-left">
                    <div className="admin-bulk-label">
                        <span className="material-symbols-outlined">rule_settings</span>
                        <span>Bulk Management</span>
                    </div>
                    <div className="admin-bulk-divider" />
                    <p className="admin-bulk-hint-text">Perform actions on selected users</p>
                </div>
                <div className="admin-bulk-bar-right">
                    <div className="admin-select-wrapper">
                        <select
                            className="admin-select admin-select--sm"
                            value={bulkRole}
                            onChange={(e) => setBulkRole(e.target.value)}
                        >
                            <option value="" disabled>Change Role</option>
                            <option>Employee</option>
                            <option>Manager</option>
                            <option>Finance Admin</option>
                            <option>System Auditor</option>
                        </select>
                        <span className="material-symbols-outlined admin-select-icon">expand_more</span>
                    </div>
                    <div className="admin-select-wrapper">
                        <select
                            className="admin-select admin-select--sm"
                            value={bulkDept}
                            onChange={(e) => setBulkDept(e.target.value)}
                        >
                            <option value="" disabled>Change Department</option>
                            {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
                        </select>
                        <span className="material-symbols-outlined admin-select-icon">expand_more</span>
                    </div>
                    <button
                        type="button"
                        className="admin-btn-primary admin-btn-primary--sm"
                        disabled={selectedUsers.length === 0}
                        id="admin-apply-bulk-btn"
                    >
                        Apply to Selection
                    </button>
                </div>
            </div>

            {/* User Directory Table */}
            <div className="admin-card admin-table-card">
                <div className="admin-table-header">
                    <div className="admin-table-title-group">
                        <h2 className="admin-card-title">Active &amp; Pending Directory</h2>
                        <div className="admin-user-count">
                            <span className="admin-status-dot admin-status-dot--active" />
                            <span>All Users (142)</span>
                        </div>
                    </div>
                    <div className="admin-table-actions">
                        <div className="admin-filter-btn-wrapper">
                            <span className="material-symbols-outlined admin-filter-icon">filter_list</span>
                            <button className="admin-filter-btn" id="admin-filter-btn">Filter</button>
                        </div>
                    </div>
                </div>

                {/* Scrollable table wrapper for small screens */}
                <div className="admin-table-scroll">
                    <table className="admin-table">
                        <thead>
                            <tr>
                                <th className="admin-th admin-th--check">
                                    <input
                                        type="checkbox"
                                        className="admin-checkbox"
                                        checked={selectedUsers.length === MOCK_USERS.length}
                                        onChange={toggleAll}
                                        aria-label="Select all"
                                    />
                                </th>
                                <th className="admin-th">User</th>
                                <th className="admin-th admin-th--hide-sm">Department</th>
                                <th className="admin-th admin-th--hide-sm">Role</th>
                                <th className="admin-th">Status</th>
                                <th className="admin-th admin-th--right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {MOCK_USERS.map((u) => (
                                <tr key={u.id} className={`admin-tr ${selectedUsers.includes(u.id) ? 'admin-tr--selected' : ''}`}>
                                    <td className="admin-td admin-td--check">
                                        <input
                                            type="checkbox"
                                            className="admin-checkbox"
                                            checked={selectedUsers.includes(u.id)}
                                            onChange={() => toggleUser(u.id)}
                                            aria-label={`Select ${u.name}`}
                                        />
                                    </td>
                                    <td className="admin-td">
                                        <div className="admin-user-cell">
                                            <div className={`admin-user-avatar admin-user-avatar--${u.status}`}>
                                                {u.initials}
                                            </div>
                                            <div className="admin-user-info">
                                                <p className="admin-user-name">{u.name}</p>
                                                <p className="admin-user-email">{u.email}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="admin-td admin-td--hide-sm">
                                        <span className="admin-dept-badge">{u.department}</span>
                                    </td>
                                    <td className="admin-td admin-td--hide-sm admin-td--muted">{u.role}</td>
                                    <td className="admin-td">
                                        <span className={`admin-status-badge admin-status-badge--${u.status}`}>
                                            <span className="material-symbols-outlined admin-status-icon">
                                                {u.status === 'active' ? 'check_circle' : u.status === 'pending' ? 'hourglass_empty' : 'cancel'}
                                            </span>
                                            <span className="admin-status-text">
                                                {u.status.charAt(0).toUpperCase() + u.status.slice(1)}
                                            </span>
                                        </span>
                                    </td>
                                    <td className="admin-td admin-td--right">
                                        <div className="admin-row-actions">
                                            <button className="admin-action-link" title="Change role">Role</button>
                                            <button className="admin-action-link" title="Change department">Dept</button>
                                            {u.status === 'pending' && (
                                                <button className="admin-action-link admin-action-link--resend">Resend</button>
                                            )}
                                            <button className="admin-more-btn" aria-label="More actions">
                                                <span className="material-symbols-outlined">more_vert</span>
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                <div className="admin-pagination">
                    <p className="admin-pagination-text">
                        Showing <strong>4</strong> of 142 users
                    </p>
                    <div className="admin-pagination-controls">
                        <button className="admin-page-btn" disabled aria-label="Previous page">
                            <span className="material-symbols-outlined">chevron_left</span>
                        </button>
                        <button className="admin-page-btn" aria-label="Next page">
                            <span className="material-symbols-outlined">chevron_right</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
