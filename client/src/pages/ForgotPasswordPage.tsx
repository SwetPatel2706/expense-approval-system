import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../api/auth.api';
import { AuthCard } from '../components/AuthCard';
import { AuthTextField } from '../components/AuthTextField';
import { useFormSubmit } from '../hooks/useFormSubmit';

export default function ForgotPasswordPage() {
    const { error, isLoading, submit } = useFormSubmit();
    const [email, setEmail] = useState('');
    const [sentTo, setSentTo] = useState('');

    const footer = (
        <p className="auth-footer-text">
            <Link to="/login" className="auth-link">Back to sign in</Link>
        </p>
    );

    if (sentTo) {
        return (
            <AuthCard
                tagline={`If ${sentTo} has an account, a link to reset its password is on its way. It works for 1 hour.`}
                footer={footer}
            />
        );
    }

    const handleSubmit = () =>
        submit(!email.includes('@') && 'Please enter a valid email.', async () => {
            await authApi.forgotPassword(email);
            setSentTo(email.trim());
        });

    return (
        <AuthCard
            tagline="Enter your email address and we'll send you a link to choose a new password."
            submitLabel="Send link"
            error={error}
            isLoading={isLoading}
            onSubmit={handleSubmit}
            footer={footer}
        >
            <AuthTextField
                id="forgot-email" label="Email Address" icon="mail" type="email" placeholder="name@company.com"
                value={email} onChange={setEmail} autoComplete="email"
            />
        </AuthCard>
    );
}
