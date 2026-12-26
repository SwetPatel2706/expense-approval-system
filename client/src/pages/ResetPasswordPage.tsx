import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authApi } from '../api/auth.api';
import { AuthCard } from '../components/AuthCard';
import { PasswordField } from '../components/PasswordField';
import { getPasswordProblem } from '../config/password';
import { useFormSubmit } from '../hooks/useFormSubmit';
import { useAuthStore } from '../store/useAuthStore';
import { useToastStore } from '../store/useToastStore';

/** Opened from the link in the reset email: /reset-password#<token>. */
export default function ResetPasswordPage() {
    const navigate = useNavigate();
    const token = useLocation().hash.slice(1);
    const logout = useAuthStore((s) => s.logout);
    const addToast = useToastStore((s) => s.addToast);
    const { error, isLoading, submit } = useFormSubmit();
    const [password, setPassword] = useState('');

    const handleSubmit = () =>
        submit(getPasswordProblem(password), async () => {
            await authApi.resetPassword(token, password);
            logout(); // The reset ended every session, including one in this tab
            addToast('Password changed. Please sign in.', 'success');
            navigate('/login', { replace: true });
        });

    return (
        <AuthCard
            tagline="Choose a new password. You'll be signed out on all devices."
            submitLabel="Change password"
            error={error}
            isLoading={isLoading}
            onSubmit={handleSubmit}
            footer={
                <p className="auth-footer-text">
                    Link expired? <Link to="/forgot-password" className="auth-link">Request a new one</Link>
                </p>
            }
        >
            <PasswordField id="new-password" label="New password" value={password} onChange={setPassword} isNew />
        </AuthCard>
    );
}
