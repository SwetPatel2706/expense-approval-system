import { useState } from 'react';
import { useAuthStore, DEMO_CREDENTIALS } from '../store/useAuthStore';
import { useNavigate, useLocation } from 'react-router-dom';
import './AuthPage.css';

/** Typed shape for react-router location state */
interface LocationState {
    from?: { pathname: string };
}

export default function AuthPage() {
    const { login } = useAuthStore();
    const navigate = useNavigate();
    const location = useLocation();

    const [selectedEmail, setSelectedEmail] = useState<string>(DEMO_CREDENTIALS[0].email);
    const [error, setError] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        try {
            const base = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
            const res = await fetch(`${base}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: selectedEmail, password: 'password123' }),
            });

            const data = await res.json();
            if (!res.ok) {
                setError(data.message ?? 'Login failed');
                return;
            }

            login(data.user, data.token);

            const state = location.state as LocationState | null;
            const from = state?.from?.pathname ?? '/dashboard';
            navigate(from, { replace: true });
        } catch {
            setError('Unable to connect to server');
        }
    };

    return (
        <div className="auth-container">
            <div className="auth-card">
                <div className="auth-header">
                    <div className="auth-logo">
                        <span className="material-symbols-outlined" style={{ fontSize: '32px' }}>payments</span>
                    </div>
                    <h1 className="auth-title">ExpensePro</h1>
                    <p className="auth-subtitle">Sign in to access your workspace</p>
                </div>

                <div className="auth-body">
                    <form className="auth-form" onSubmit={handleSubmit}>
                        {error && <div className="text-red-500 text-sm mb-3">{error}</div>}
                        <div className="form-group">
                            <label className="form-label">Select Demo Account</label>
                            <div className="relative">
                                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">person</span>
                                <select
                                    className="form-input"
                                    style={{ paddingLeft: '2.5rem' }}
                                    value={selectedEmail}
                                    onChange={(e) => setSelectedEmail(e.target.value)}
                                >
                                    {DEMO_CREDENTIALS.map((u) => (
                                        <option key={u.email} value={u.email}>
                                            {u.role} - {u.email}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <button type="submit" className="btn-submit w-full flex items-center justify-center gap-2">
                            <span>Sign In</span>
                            <span className="material-symbols-outlined text-[18px]">login</span>
                        </button>
                    </form>
                </div>

                <div className="auth-footer">
                    <div className="environment-badge">
                        <span className="material-symbols-outlined text-amber-500 text-[16px]">info</span>
                        <span>Mock Environment Mode</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
