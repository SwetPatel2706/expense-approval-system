import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { authApi } from '../api/auth.api';
import { AuthCard } from '../components/AuthCard';
import { AuthTextField } from '../components/AuthTextField';
import { OAuthButtons } from '../components/OAuthButtons';
import { PasswordField } from '../components/PasswordField';
import { useEmailEnabled } from '../hooks/useEmailEnabled';
import { useFormSubmit } from '../hooks/useFormSubmit';
import { useAuthStore } from '../store/useAuthStore';

interface LocationState {
    from?: { pathname: string };
}

export default function SignInPage() {
    const login = useAuthStore((s) => s.login);
    const navigate = useNavigate();
    const location = useLocation();
    const emailEnabled = useEmailEnabled();
    const { error, isLoading, submit } = useFormSubmit();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    const handleSubmit = () =>
        submit((!email || !password) && 'Please enter your email and password.', async () => {
            const session = await authApi.login(email, password);
            login(session.user, session.token);
            const from = (location.state as LocationState | null)?.from?.pathname ?? '/dashboard';
            navigate(from, { replace: true });
        });

    return (
        <AuthCard
            tagline="Sign in to submit and approve expenses"
            submitLabel="Sign In"
            error={error}
            isLoading={isLoading}
            onSubmit={handleSubmit}
            footer={
                <>
                    <OAuthButtons />
                    {emailEnabled && (
                        <p className="auth-footer-text">
                            <Link to="/forgot-password" className="auth-link">Forgot your password?</Link>
                        </p>
                    )}
                    <p className="auth-footer-text">
                        Don't have an account?{' '}
                        <Link to="/register" className="auth-link">Create an account</Link>
                    </p>
                </>
            }
        >
            <AuthTextField
                id="signin-email" label="Email Address" icon="mail" type="email" placeholder="name@company.com"
                value={email} onChange={setEmail} autoComplete="email"
            />
            <PasswordField id="signin-password" label="Password" value={password} onChange={setPassword} />
        </AuthCard>
    );
}
