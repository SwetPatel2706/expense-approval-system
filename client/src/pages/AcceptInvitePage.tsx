import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authApi } from '../api/auth.api';
import { splitFullName } from '../adapters/person';
import { AuthCard } from '../components/AuthCard';
import { AuthTextField } from '../components/AuthTextField';
import { PasswordField } from '../components/PasswordField';
import { getPasswordProblem } from '../config/password';
import { useFormSubmit } from '../hooks/useFormSubmit';
import { useAuthStore } from '../store/useAuthStore';

/**
 * Opened from an invitation link: /accept-invite#<token>. The token is in the
 * URL fragment because browsers never send that part to a server or in a Referer.
 */
export default function AcceptInvitePage() {
    const navigate = useNavigate();
    const token = useLocation().hash.slice(1);
    const login = useAuthStore((s) => s.login);
    const { error, isLoading, submit } = useFormSubmit();

    const [fullName, setFullName] = useState('');
    const [password, setPassword] = useState('');

    const handleSubmit = () =>
        submit(fullName.trim() ? getPasswordProblem(password) : 'Please enter your full name.', async () => {
            const session = await authApi.acceptInvite({ token, ...splitFullName(fullName), password });
            login(session.user, session.token);
            navigate('/dashboard', { replace: true });
        });

    return (
        <AuthCard
            tagline="You've been invited to join your team. Choose a password to get started."
            submitLabel="Join Team"
            error={error}
            isLoading={isLoading}
            onSubmit={handleSubmit}
            footer={
                <p className="auth-footer-text">
                    Already have an account?{' '}
                    <Link to="/login" className="auth-link">Sign in instead</Link>
                </p>
            }
        >
            <AuthTextField
                id="reg-name" label="Full Name" icon="person" placeholder="Enter your full name"
                value={fullName} onChange={setFullName} autoComplete="name"
            />
            <PasswordField id="reg-password" label="Password" value={password} onChange={setPassword} isNew />
        </AuthCard>
    );
}
