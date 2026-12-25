import { useState } from 'react';
import { userApi } from '../api/user.api';
import { InlineError } from '../components/InlineError';
import { PasswordField } from '../components/PasswordField';
import { getPasswordProblem } from '../config/password';
import { useFormSubmit } from '../hooks/useFormSubmit';
import { useAuthStore } from '../store/useAuthStore';
import { useToastStore } from '../store/useToastStore';
import './auth.css';
import './AccountPage.css';

export default function AccountPage() {
    const user = useAuthStore((s) => s.user);
    const login = useAuthStore((s) => s.login);
    const addToast = useToastStore((s) => s.addToast);
    const { error, isLoading, submit } = useFormSubmit();
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');

    const handleSubmit = () =>
        submit(currentPassword ? getPasswordProblem(newPassword) : 'Please enter your current password.', async () => {
            const session = await userApi.changePassword(currentPassword, newPassword);
            login(session.user, session.token);
            setCurrentPassword('');
            setNewPassword('');
            addToast('Password changed. Other devices have been signed out.', 'success');
        });

    return (
        <div className="account-page">
            <header className="page-heading">
                <h2>My Account</h2>
                <p>{user?.email}</p>
            </header>

            <form
                className="account-card"
                onSubmit={(e) => {
                    e.preventDefault();
                    void handleSubmit();
                }}
                noValidate
            >
                <h3>Change password</h3>
                {error && <InlineError message={error} />}
                <PasswordField
                    id="current-password" label="Current password"
                    value={currentPassword} onChange={setCurrentPassword}
                />
                <PasswordField
                    id="new-password" label="New password"
                    value={newPassword} onChange={setNewPassword} isNew
                />
                <button type="submit" className="btn btn--primary" disabled={isLoading}>
                    {isLoading ? 'Saving...' : 'Change password'}
                </button>
            </form>
        </div>
    );
}
