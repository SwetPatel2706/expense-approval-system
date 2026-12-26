import type { ReactNode } from 'react';
import '../pages/auth.css';

interface AuthCardProps {
    tagline: string;
    error?: string;
    submitLabel?: string;
    isLoading?: boolean;
    onSubmit?: () => void;
    /** The form's fields, or a message when there is nothing to submit */
    children?: ReactNode;
    footer?: ReactNode;
}

/** The centred card shared by every page that works without being signed in. */
export function AuthCard({ tagline, error, submitLabel, isLoading, onSubmit, children, footer }: AuthCardProps) {
    return (
        <div className="auth-page">
            <div className="auth-bg-orb auth-bg-orb--top" />
            <div className="auth-bg-orb auth-bg-orb--bottom" />

            <main className="auth-card">
                <header className="auth-header">
                    <div className="auth-logo-row">
                        <span className="material-symbols-outlined auth-logo-icon--inline" aria-hidden="true">
                            account_balance_wallet
                        </span>
                        <h1 className="auth-brand">Nexus</h1>
                    </div>
                    <p className="auth-tagline">{tagline}</p>
                </header>

                {onSubmit ? (
                    <form
                        className="auth-form"
                        onSubmit={(e) => {
                            e.preventDefault();
                            onSubmit();
                        }}
                        noValidate
                    >
                        {error && (
                            <div className="auth-error" role="alert">
                                <span className="material-symbols-outlined" aria-hidden="true">error</span>
                                <span>{error}</span>
                            </div>
                        )}
                        {children}
                        <button type="submit" className="auth-btn-primary" disabled={isLoading}>
                            {isLoading ? <span className="auth-spinner" /> : submitLabel}
                        </button>
                    </form>
                ) : (
                    children
                )}

                {footer && <footer className="auth-footer">{footer}</footer>}
            </main>
        </div>
    );
}
