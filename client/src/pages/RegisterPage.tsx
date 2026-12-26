import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../api/auth.api';
import { splitFullName } from '../adapters/person';
import { AuthCard } from '../components/AuthCard';
import { AuthTextField } from '../components/AuthTextField';
import { Loader } from '../components/Loader';
import { OAuthButtons } from '../components/OAuthButtons';
import { PasswordField } from '../components/PasswordField';
import { getPasswordProblem } from '../config/password';
import { useEmailEnabled } from '../hooks/useEmailEnabled';
import { useFormSubmit } from '../hooks/useFormSubmit';
import { useAuthStore } from '../store/useAuthStore';

/**
 * Self-service sign-up: creates a new company with this person as its admin.
 * If the server sends email, the password is chosen through the emailed link.
 */
export default function RegisterPage() {
    const navigate = useNavigate();
    const login = useAuthStore((s) => s.login);
    const emailEnabled = useEmailEnabled();
    const { error, isLoading, submit } = useFormSubmit();

    const [fullName, setFullName] = useState('');
    const [companyName, setCompanyName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [sentTo, setSentTo] = useState('');

    if (emailEnabled === null) return <Loader />;

    if (sentTo) {
        return (
            <AuthCard
                tagline={`We sent a link to ${sentTo}. Open it within 24 hours to finish setting up your company.`}
                footer={
                    <p className="auth-footer-text">
                        Nothing there? Check your spam folder or{' '}
                        <button type="button" className="auth-link auth-link--button" onClick={() => setSentTo('')}>
                            try again
                        </button>
                    </p>
                }
            />
        );
    }

    const getProblem = () => {
        if (!fullName.trim()) return 'Please enter your full name.';
        if (!companyName.trim()) return 'Please enter your company name.';
        if (!email.includes('@')) return 'Please enter a valid work email.';
        return emailEnabled ? undefined : getPasswordProblem(password);
    };

    const handleSubmit = () =>
        submit(getProblem(), async () => {
            const result = await authApi.register({
                companyName,
                ...splitFullName(fullName),
                email,
                ...(!emailEnabled && { password }),
            });
            if ('emailSent' in result) {
                setSentTo(email.trim());
            } else {
                login(result.user, result.token);
                navigate('/dashboard', { replace: true });
            }
        });

    return (
        <AuthCard
            tagline="Set up your company. You'll be its administrator and can invite your team next."
            submitLabel={emailEnabled ? 'Continue' : 'Create Account'}
            error={error}
            isLoading={isLoading}
            onSubmit={handleSubmit}
            footer={
                <>
                    <OAuthButtons />
                    <p className="auth-footer-text">
                        Already have an account?{' '}
                        <Link to="/login" className="auth-link">Sign in instead</Link>
                    </p>
                    <p className="auth-footer-text">
                        Joining an existing company? Ask its administrator for an invitation.
                    </p>
                </>
            }
        >
            <AuthTextField
                id="reg-name" label="Full Name" icon="person" placeholder="Enter your full name"
                value={fullName} onChange={setFullName} autoComplete="name"
            />
            <AuthTextField
                id="reg-company" label="Company Name" icon="apartment" placeholder="Your company"
                value={companyName} onChange={setCompanyName} autoComplete="organization" maxLength={100}
            />
            <AuthTextField
                id="reg-email" label="Work Email" icon="mail" type="email" placeholder="name@company.com"
                value={email} onChange={setEmail} autoComplete="email"
            />
            {!emailEnabled && (
                <PasswordField id="reg-password" label="Password" value={password} onChange={setPassword} isNew />
            )}
        </AuthCard>
    );
}
