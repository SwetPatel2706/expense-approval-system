import type { InputHTMLAttributes } from 'react';

interface AuthTextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
    id: string;
    label: string;
    icon: string;
    onChange: (value: string) => void;
}

export const AuthTextField = ({ label, icon, onChange, ...input }: AuthTextFieldProps) => (
    <div className="auth-field">
        <label htmlFor={input.id} className="auth-label">{label}</label>
        <div className="auth-input-wrapper">
            <span className="material-symbols-outlined auth-input-icon" aria-hidden="true">{icon}</span>
            <input type="text" className="auth-input" required {...input} onChange={(e) => onChange(e.target.value)} />
        </div>
    </div>
);
