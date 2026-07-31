import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { RequireAuth } from './components/RequireAuth';
import SignInPage from './pages/SignInPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import ExpensesPage from './pages/ExpensesPage';
import CreateExpensePage from './pages/CreateExpensePage';
import ExpenseDetailPage from './pages/ExpenseDetailPage';
import ApprovalsPage from './pages/ApprovalsPage';
import AdminInviteUsersPage from './pages/AdminInviteUsersPage';
import { ToastContainer } from './components/Toast';
import LandingPage from './pages/LandingPage';
import { useAuthStore } from './store/useAuthStore';

function App() {
    const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
    return (
        <>
            <ToastContainer />
            <Routes>
                {/* Public auth routes */}
                <Route path="/login" element={<SignInPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/" element={<LandingPage />} />

                {/* Protected Routes */}
                <Route element={<RequireAuth />}>
                    <Route element={<Layout />}>
                        <Route path="/dashboard" element={<DashboardPage />} />
                        <Route path="/expenses" element={<ExpensesPage />} />
                        <Route path="/expenses/new" element={<CreateExpensePage />} />
                        <Route path="/expenses/:id" element={<ExpenseDetailPage />} />

                        {/* Manager/Admin Only */}
                        <Route element={<RequireAuth allowedRoles={['MANAGER', 'ADMIN']} />}>
                            <Route path="/approvals" element={<ApprovalsPage />} />
                        </Route>

                        {/* Admin Only */}
                        <Route element={<RequireAuth allowedRoles={['ADMIN']} />}>
                            <Route path="/admin/users" element={<AdminInviteUsersPage />} />
                        </Route>
                    </Route>
                </Route>

                <Route path="*" element={<Navigate to={isAuthenticated ? '/dashboard' : '/'} replace />} />
            </Routes>
        </>
    );
}

export default App;
