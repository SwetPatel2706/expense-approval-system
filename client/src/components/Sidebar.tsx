import { NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import clsx from 'clsx';
import './Sidebar.css';

type SidebarProps = {
    isOpen?: boolean;
    onClose?: () => void;
};

export const Sidebar = ({ isOpen, onClose }: SidebarProps) => {
    const { user, logout } = useAuthStore();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate('/login', { replace: true });
    };

    if (!user) return null;

    const isManagerOrAdmin = user.role === 'MANAGER' || user.role === 'ADMIN';
    const isAdmin = user.role === 'ADMIN';

    // Derive display name from email
    const displayName = user.email.split('@')[0]
        .replace(/[._-]/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());

    const roleLabel: Record<string, string> = {
        EMPLOYEE: 'Employee',
        MANAGER: 'Manager',
        ADMIN: 'Administrator',
    };

    return (
        <aside className={clsx('sidebar', isOpen && 'sidebar--open')}>
            {/* Brand Header */}
            <div className="sidebar-header">
                <div className="brand-icon">
                    <span className="material-symbols-outlined">payments</span>
                </div>
                <div className="brand-text">
                    <h1>Nexus</h1>
                    <p>Expense Portal</p>
                </div>
            </div>

            {/* Navigation */}
            <nav className="sidebar-nav">
                <NavLink
                    to="/dashboard"
                    end
                    className={({ isActive }) => clsx('nav-link', isActive && 'active')}
                    onClick={onClose}
                >
                    <span className="material-symbols-outlined icon">grid_view</span>
                    <span className="label">Dashboard</span>
                </NavLink>

                <NavLink
                    to="/expenses"
                    className={({ isActive }) => clsx('nav-link', isActive && 'active')}
                    onClick={onClose}
                >
                    <span className="material-symbols-outlined icon">receipt_long</span>
                    <span className="label">My Expenses</span>
                </NavLink>

                {isManagerOrAdmin && (
                    <NavLink
                        to="/approvals"
                        className={({ isActive }) => clsx('nav-link', isActive && 'active')}
                        onClick={onClose}
                    >
                        <span className="material-symbols-outlined icon">check_circle</span>
                        <span className="label">Approvals</span>
                    </NavLink>
                )}

                {isAdmin && (
                    <>
                        <div className="nav-section-label">Administration</div>
                        <NavLink
                            to="/admin/users"
                            className={({ isActive }) => clsx('nav-link', isActive && 'active')}
                            onClick={onClose}
                        >
                            <span className="material-symbols-outlined icon">manage_accounts</span>
                            <span className="label">User Management</span>
                        </NavLink>
                    </>
                )}
            </nav>

            {/* Footer: User Card + Logout */}
            <div className="sidebar-footer">
                <div className="user-card">
                    <div className="user-avatar">
                        <span className="material-symbols-outlined">person</span>
                    </div>
                    <div className="user-info">
                        <div className="user-name">{displayName}</div>
                        <div className="user-role">{roleLabel[user.role] ?? user.role}</div>
                    </div>
                    <button
                        className="sidebar-logout-btn"
                        onClick={handleLogout}
                        title="Sign out"
                        aria-label="Sign out"
                    >
                        <span className="material-symbols-outlined">logout</span>
                    </button>
                </div>
            </div>
        </aside>
    );
};
