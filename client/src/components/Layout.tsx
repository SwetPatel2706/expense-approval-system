import { Suspense, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './ErrorBoundary';
import { Sidebar } from './Sidebar';
import { Loader } from './Loader';
import { getDisplayName } from '../adapters/person';
import { useAuthStore } from '../store/useAuthStore';
import './Layout.css';

export const Layout = () => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const { user } = useAuthStore();
    const { pathname } = useLocation();

    const toggleSidebar = () => setIsSidebarOpen((open) => !open);
    const closeSidebar = () => setIsSidebarOpen(false);

    return (
        <div className="flex min-h-screen bg-slate-50">
            <Sidebar isOpen={isSidebarOpen} onClose={closeSidebar} />
            {isSidebarOpen && <div className="sidebar-backdrop" onClick={closeSidebar} />}
            <main className="flex-1 p-8 ml-64 layout-main">
                <header className="layout-header">
                    <button
                        type="button"
                        className="layout-menu-button"
                        onClick={toggleSidebar}
                        aria-label="Toggle navigation"
                    >
                        <span className="material-symbols-outlined" aria-hidden="true">menu</span>
                    </button>
                    <div className="layout-header-title">
                        Hello, {user ? getDisplayName(user) : 'there'}
                    </div>
                </header>
                <ErrorBoundary resetKey={pathname}>
                    <Suspense fallback={<Loader />}>
                        <Outlet />
                    </Suspense>
                </ErrorBoundary>
            </main>
        </div>
    );
};
