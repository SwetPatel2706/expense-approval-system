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

function App() {
    return (
        <>
            <ToastContainer />
            <Routes>
                {/* Public auth routes */}
                <Route path="/login" element={<SignInPage />} />
                <Route path="/register" element={<RegisterPage />} />

                {/* Protected Routes */}
                <Route element={<RequireAuth />}>
                    <Route element={<Layout />}>
                        <Route path="/" element={<DashboardPage />} />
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

                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </>
    );
}

export default App;
