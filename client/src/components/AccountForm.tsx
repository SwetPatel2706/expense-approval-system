import { useState } from 'react';
import type { ReactNode } from 'react';
import { getErrorMessage } from '../api/http';
import { splitFullName } from '../adapters/person';
import { useAuthStore } from '../store/useAuthStore';
import type { Session } from '../types';
import '../pages/auth.css';

type PasswordStrength = 'none' | 'weak' | 'fair' | 'strong' | 'very-strong';

function getPasswordStrength(pw: string): PasswordStrength {
    if (!pw) return 'none';
    let s = 0;
    if (pw.length >= 8)  s++;
    if (pw.length >= 12) s++;
    if (/[A-Z]/.test(pw)) s++;
    if (/[0-9]/.test(pw)) s++;
    if (/[^A-Za-z0-9]/.test(pw)) s++;
    return s <= 1 ? 'weak' : s === 2 ? 'fair' : s === 3 ? 'strong' : 'very-strong';
}

const STRENGTH_LABEL: Record<PasswordStrength, string> = {
    none: '', weak: 'WEAK', fair: 'FAIR', strong: 'STRONG', 'very-strong': 'VERY STRONG',
};
const STRENGTH_BARS: Record<PasswordStrength, number> = {
    none: 0, weak: 1, fair: 2, strong: 3, 'very-strong': 4,
};

const MIN_PASSWORD_LENGTH = 8;

export interface AccountDetails {
    companyName: string;
    firstName: string;
    lastName: string;
    email: string;
    password: string;
}

interface AccountFormProps {
    tagline: string;
    submitLabel: string;
    /** Also ask for the company name and email. Off for invitations, which settle both. */
    isNewCompany: boolean;
    createAccount: (details: AccountDetails) => Promise<Session>;
    onSignedIn: () => void;
    children?: ReactNode;
}

/** Card with the "create your account" form, shared by sign-up and invitations. */
export function AccountForm({
    tagline,
    submitLabel,
    isNewCompany,
    createAccount,
    onSignedIn,
    children,
}: AccountFormProps) {
    const login = useAuthStore((s) => s.login);
    const [fullName, setFullName] = useState('');
    const [companyName, setCompanyName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const strength = getPasswordStrength(password);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (!fullName.trim()) { setError('Please enter your full name.'); return; }
        if (isNewCompany && !companyName.trim()) { setError('Please enter your company name.'); return; }
        if (isNewCompany && !email.includes('@')) { setError('Please enter a valid work email.'); return; }
        if (password.length < MIN_PASSWORD_LENGTH) {
            setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
            return;
        }

        setIsLoading(true);
        try {
            const session = await createAccount({ companyName, ...splitFullName(fullName), email, password });
            login(session.user, session.token);
            onSignedIn();
        } catch (err) {
            setError(getErrorMessage(err, 'Something went wrong. Please try again.'));
            setIsLoading(false);
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-bg-orb auth-bg-orb--top" />
            <div className="auth-bg-orb auth-bg-orb--bottom" />

            <main className="auth-card">
                <header className="auth-header">
                    <div className="auth-logo-row">
                        <span className="material-symbols-outlined auth-logo-icon--inline">
                            account_balance_wallet
                        </span>
                        <h1 className="auth-brand">Nexus</h1>
                    </div>
                    <p className="auth-tagline">
                        {tagline}
                    </p>
                </header>

                <form className="auth-form" onSubmit={handleSubmit} noValidate>
                    {error && (
                        <div className="auth-error" role="alert">
                            <span className="material-symbols-outlined">error</span>
                            <span>{error}</span>
                        </div>
                    )}

                    <div className="auth-field">
                        <label htmlFor="reg-name" className="auth-label">Full Name</label>
                        <div className="auth-input-wrapper">
                            <span className="material-symbols-outlined auth-input-icon">person</span>
                            <input
                                id="reg-name" type="text"
                                className="auth-input"
                                placeholder="Enter your full name"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                autoComplete="name" required
                            />
                        </div>
                    </div>

                    {isNewCompany && (
                        <div className="auth-field">
                            <label htmlFor="reg-company" className="auth-label">Company Name</label>
                            <div className="auth-input-wrapper">
                                <span className="material-symbols-outlined auth-input-icon">apartment</span>
                                <input
                                    id="reg-company" type="text"
                                    className="auth-input"
                                    placeholder="Your company"
                                    value={companyName}
                                    onChange={(e) => setCompanyName(e.target.value)}
                                    maxLength={100}
                                    autoComplete="organization" required
                                />
                            </div>
                        </div>
                    )}

                    {isNewCompany && (
                        <div className="auth-field">
                            <label htmlFor="reg-email" className="auth-label">Work Email</label>
                            <div className="auth-input-wrapper">
                                <span className="material-symbols-outlined auth-input-icon">mail</span>
                                <input
                                    id="reg-email" type="email"
                                    className="auth-input"
                                    placeholder="name@company.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    autoComplete="email" required
                                />
                            </div>
                        </div>
                    )}

                    <div className="auth-field">
                        <label htmlFor="reg-password" className="auth-label">Password</label>
                        <div className="auth-input-wrapper">
                            <span className="material-symbols-outlined auth-input-icon">lock</span>
                            <input
                                id="reg-password"
                                type={showPassword ? 'text' : 'password'}
                                className="auth-input auth-input--password"
                                placeholder="Create a secure password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                autoComplete="new-password" required
                            />
                            <button
                                type="button"
                                className="auth-toggle-visibility"
                                onClick={() => setShowPassword((v) => !v)}
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                            >
                                <span className="material-symbols-outlined">
                                    {showPassword ? 'visibility_off' : 'visibility'}
                                </span>
                            </button>
                        </div>
                        {password && (
                            <div className="auth-strength">
                                <div className="auth-strength-bars">
                                    {[1,2,3,4].map((n) => (
                                        <div
                                            key={n}
                                            className={`auth-strength-bar auth-strength-bar--${strength} ${n <= STRENGTH_BARS[strength] ? 'auth-strength-bar--active' : ''}`}
                                        />
                                    ))}
                                </div>
                                <span className={`auth-strength-label auth-strength-label--${strength}`}>
                                    STRENGTH: {STRENGTH_LABEL[strength]}
                                </span>
                            </div>
                        )}
                    </div>

                    <button type="submit" className="auth-btn-primary" disabled={isLoading}>
                        {isLoading ? <span className="auth-spinner" /> : submitLabel}
                    </button>
                </form>

                {children}
            </main>
        </div>
    );
}
