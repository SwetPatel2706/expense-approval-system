import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import { useToastStore } from '../store/useToastStore';
import { ENABLE_OAUTH } from '../config/features';
import './auth.css';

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

export default function RegisterPage() {
    const login = useAuthStore((s) => s.login);
    const navigate = useNavigate();
    const addToast = useToastStore((s) => s.addToast);

    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [termsAccepted, setTermsAccepted] = useState(false);
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const strength = getPasswordStrength(password);
    const handleOAuthClick = () => addToast('Social sign-in is coming soon.', 'info');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (!fullName.trim())       { setError('Please enter your full name.'); return; }
        if (!email.includes('@'))   { setError('Please enter a valid work email.'); return; }
        if (password.length < 6)   { setError('Password must be at least 6 characters.'); return; }
        if (!termsAccepted)        { setError('Please accept the Terms of Service to continue.'); return; }

        setIsLoading(true);

        try {
            // TODO: Replace with a real /auth/register endpoint when available
            const base = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
            const res = await fetch(`${base}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password }),
            });

            const data = await res.json();

            if (!res.ok) {
                setError(data.message ?? 'Registration failed.');
                setIsLoading(false);
                return;
            }

            login(data.user, data.token);
            navigate('/dashboard', { replace: true });
        } catch {
            setError('Unable to reach the server. Please try again.');
        }
        setIsLoading(false);
    };

    return (
        <div className="auth-page">
            <div className="auth-bg-orb auth-bg-orb--top" />
            <div className="auth-bg-orb auth-bg-orb--bottom" />

            <main className="auth-card" role="main">
                <header className="auth-header">
                    <div className="auth-logo-row">
                        <span className="material-symbols-outlined auth-logo-icon--inline">
                            account_balance_wallet
                        </span>
                        <h1 className="auth-brand">Nexus</h1>
                    </div>
                    <p className="auth-tagline">
                        Join thousands of enterprises managing expenses with precision.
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

                    <div className="auth-terms">
                        <input
                            id="reg-terms" type="checkbox"
                            className="auth-checkbox"
                            checked={termsAccepted}
                            onChange={(e) => setTermsAccepted(e.target.checked)}
                        />
                        <label htmlFor="reg-terms" className="auth-terms-label">
                            By creating an account, I agree to the{' '}
                            <a href="#" className="auth-link">Terms of Service</a> and{' '}
                            <a href="#" className="auth-link">Privacy Policy</a>.
                        </label>
                    </div>

                    <button
                        type="submit"
                        className="auth-btn-primary"
                        disabled={isLoading}
                        id="register-submit-btn"
                    >
                        {isLoading ? <span className="auth-spinner" /> : 'Create Account'}
                    </button>
                </form>

                {ENABLE_OAUTH && <div className="auth-divider">
                    <div className="auth-divider-line" />
                    <span className="auth-divider-text">OR</span>
                    <div className="auth-divider-line" />
                </div>}

                {ENABLE_OAUTH && <div className="auth-sso">
                    <button type="button" className="auth-sso-btn" id="register-google-btn" onClick={handleOAuthClick}>
                        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                        </svg>
                        Sign up with Google
                    </button>
                </div>}

                <footer className="auth-footer">
                    <p className="auth-footer-text">
                        Already have an account?{' '}
                        <Link to="/login" className="auth-link">Sign in instead</Link>
                    </p>
                </footer>
            </main>

            <a href="#" className="auth-help-link">
                <span className="material-symbols-outlined">help</span>
                Need help?
            </a>
        </div>
    );
}
