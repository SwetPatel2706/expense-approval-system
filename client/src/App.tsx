import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { RequireAuth } from './components/RequireAuth';
import { Loader } from './components/Loader';
import { ToastContainer } from './components/Toast';
import { useAuthStore } from './store/useAuthStore';

// Each page is downloaded when it is first opened
const AccountPage = lazy(() => import('./pages/AccountPage'));
const CompleteRegistrationPage = lazy(() => import('./pages/CompleteRegistrationPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const SignInPage = lazy(() => import('./pages/SignInPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const ExpensesPage = lazy(() => import('./pages/ExpensesPage'));
const ExpenseFormPage = lazy(() => import('./pages/ExpenseFormPage'));
const ExpenseDetailPage = lazy(() => import('./pages/ExpenseDetailPage'));
const AcceptInvitePage = lazy(() => import('./pages/AcceptInvitePage'));
const ApprovalsPage = lazy(() => import('./pages/ApprovalsPage'));
const AdminInviteUsersPage = lazy(() => import('./pages/AdminInviteUsersPage'));
const LandingPage = lazy(() => import('./pages/LandingPage'));

function App() {
    const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
    const isRestoring = useAuthStore((s) => s.isRestoring);

    // Wait for the saved session, so a reload doesn't bounce through /login
    if (isRestoring) return <Loader />;

    return (
        <>
            <ToastContainer />
            <Suspense fallback={<Loader />}>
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
            </Suspense>
        </>
    );
}

export default App;
