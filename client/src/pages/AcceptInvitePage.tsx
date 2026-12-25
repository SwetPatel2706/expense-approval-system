import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authApi } from '../api/auth.api';
import { AccountForm } from '../components/AccountForm';

/**
 * Opened from an invitation link: /accept-invite#<token>. The token is in the
 * URL fragment because browsers never send that part to a server or in a Referer.
 */
export default function AcceptInvitePage() {
    const navigate = useNavigate();
    const token = useLocation().hash.slice(1);

    return (
        <AccountForm
            tagline="You've been invited to join your team. Choose a password to get started."
            submitLabel="Join Team"
            isNewCompany={false}
            createAccount={({ firstName, lastName, password }) =>
                authApi.acceptInvite({ token, firstName, lastName, password })
            }
            onSignedIn={() => navigate('/dashboard', { replace: true })}
        >
            <footer className="auth-footer">
                <p className="auth-footer-text">
                    Already have an account?{' '}
                    <Link to="/login" className="auth-link">Sign in instead</Link>
                </p>
            </footer>
        </AccountForm>
    );
}
