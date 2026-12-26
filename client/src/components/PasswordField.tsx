import { useState } from 'react';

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

interface PasswordFieldProps {
    id: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    /** A password that is being chosen, rather than one that already exists */
    isNew?: boolean;
}

/** Password input with a show/hide button and, for new passwords, a strength meter. */
export function PasswordField({ id, label, value, onChange, isNew = false }: PasswordFieldProps) {
    const [visible, setVisible] = useState(false);
    const strength = getPasswordStrength(value);

    return (
        <div className="auth-field">
            <label htmlFor={id} className="auth-label">{label}</label>
            <div className="auth-input-wrapper">
                <span className="material-symbols-outlined auth-input-icon" aria-hidden="true">lock</span>
                <input
                    id={id}
                    type={visible ? 'text' : 'password'}
                    className="auth-input auth-input--password"
                    placeholder={isNew ? 'At least 8 characters' : '••••••••'}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    autoComplete={isNew ? 'new-password' : 'current-password'}
                    required
                />
                <button
                    type="button"
                    className="auth-toggle-visibility"
                    onClick={() => setVisible((v) => !v)}
                    aria-label={visible ? 'Hide password' : 'Show password'}
                >
                    <span className="material-symbols-outlined" aria-hidden="true">
                        {visible ? 'visibility_off' : 'visibility'}
                    </span>
                </button>
            </div>
            {isNew && value && (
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
    );
}
