import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authApi } from '../api/auth.api';
import { AuthCard } from '../components/AuthCard';
import { PasswordField } from '../components/PasswordField';
import { getPasswordProblem } from '../config/password';
import { useFormSubmit } from '../hooks/useFormSubmit';
import { useAuthStore } from '../store/useAuthStore';

/** Opened from the link in the sign-up email: /complete-registration#<token>. */
export default function CompleteRegistrationPage() {
    const navigate = useNavigate();
    const token = useLocation().hash.slice(1);
    const login = useAuthStore((s) => s.login);
    const { error, isLoading, submit } = useFormSubmit();
    const [password, setPassword] = useState('');

    const handleSubmit = () =>
        submit(getPasswordProblem(password), async () => {
            const session = await authApi.completeRegistration(token, password);
            login(session.user, session.token);
            navigate('/dashboard', { replace: true });
        });

    return (
        <AuthCard
            tagline="Your email address is confirmed. Choose a password to finish setting up your company."
            submitLabel="Create Account"
            error={error}
            isLoading={isLoading}
            onSubmit={handleSubmit}
            footer={
                <p className="auth-footer-text">
                    Link expired? <Link to="/register" className="auth-link">Sign up again</Link>
                </p>
            }
        >
            <PasswordField id="password" label="Password" value={password} onChange={setPassword} isNew />
        </AuthCard>
    );
}
