import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import { getDisplayName, ROLE_LABELS } from '../adapters/person';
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

    return (
        <aside className={clsx('sidebar', isOpen && 'sidebar--open')}>
            {/* Brand Header */}
            <div className="sidebar-header">
                <div className="brand-icon">
                    <span className="material-symbols-outlined" aria-hidden="true">payments</span>
                </div>
                <div className="brand-text">
                    <h1>Nexus</h1>
                    <p title={user.companyName}>{user.companyName}</p>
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
                    <span className="material-symbols-outlined icon" aria-hidden="true">grid_view</span>
                    <span className="label">Dashboard</span>
                </NavLink>

                <NavLink
                    to="/expenses"
                    className={({ isActive }) => clsx('nav-link', isActive && 'active')}
                    onClick={onClose}
                >
                    <span className="material-symbols-outlined icon" aria-hidden="true">receipt_long</span>
                    <span className="label">{isAdmin ? 'Company Expenses' : 'My Expenses'}</span>
                </NavLink>

                {isManagerOrAdmin && (
                    <NavLink
                        to="/approvals"
                        className={({ isActive }) => clsx('nav-link', isActive && 'active')}
                        onClick={onClose}
                    >
                        <span className="material-symbols-outlined icon" aria-hidden="true">check_circle</span>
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
                            <span className="material-symbols-outlined icon" aria-hidden="true">manage_accounts</span>
                            <span className="label">User Management</span>
                        </NavLink>
                    </>
                )}
            </nav>

            {/* Footer: User Card + Logout */}
            <div className="sidebar-footer">
                <div className="user-card">
                    <Link to="/account" className="user-link" title="My account" onClick={onClose}>
                        <span className="user-avatar">
                            <span className="material-symbols-outlined" aria-hidden="true">person</span>
                        </span>
                        <span className="user-info">
                            <span className="user-name">{getDisplayName(user)}</span>
                            <span className="user-role">{ROLE_LABELS[user.role]}</span>
                        </span>
                    </Link>
                    <button
                        className="sidebar-logout-btn"
                        onClick={handleLogout}
                        title="Sign out"
                        aria-label="Sign out"
                    >
                        <span className="material-symbols-outlined" aria-hidden="true">logout</span>
                    </button>
                </div>
            </div>
        </aside>
    );
};
