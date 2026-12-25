import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { RequireAuth } from './components/RequireAuth';
import AccountPage from './pages/AccountPage';
import CompleteRegistrationPage from './pages/CompleteRegistrationPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import SignInPage from './pages/SignInPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import ExpensesPage from './pages/ExpensesPage';
import ExpenseFormPage from './pages/ExpenseFormPage';
import ExpenseDetailPage from './pages/ExpenseDetailPage';
import AcceptInvitePage from './pages/AcceptInvitePage';
import ApprovalsPage from './pages/ApprovalsPage';
import AdminInviteUsersPage from './pages/AdminInviteUsersPage';
import { Loader } from './components/Loader';
import { ToastContainer } from './components/Toast';
import LandingPage from './pages/LandingPage';
import { useAuthStore } from './store/useAuthStore';

function App() {
    const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
    const isRestoring = useAuthStore((s) => s.isRestoring);

    // Wait for the saved session, so a reload doesn't bounce through /login
    if (isRestoring) return <Loader />;

    return (
        <>
            <ToastContainer />
            <Routes>
                {/* Public auth routes */}
                <Route path="/login" element={<SignInPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/complete-registration" element={<CompleteRegistrationPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/accept-invite" element={<AcceptInvitePage />} />
                <Route path="/" element={<LandingPage />} />

                {/* Protected Routes */}
                <Route element={<RequireAuth />}>
                    <Route element={<Layout />}>
                        <Route path="/dashboard" element={<DashboardPage />} />
                        <Route path="/account" element={<AccountPage />} />
                        <Route path="/expenses" element={<ExpensesPage />} />
                        <Route path="/expenses/:id" element={<ExpenseDetailPage />} />
                        <Route path="/expenses/:id/edit" element={<ExpenseFormPage />} />

                        {/* Admins review expenses but don't create them */}
                        <Route element={<RequireAuth allowedRoles={['EMPLOYEE', 'MANAGER']} />}>
                            <Route path="/expenses/new" element={<ExpenseFormPage />} />
                        </Route>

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
