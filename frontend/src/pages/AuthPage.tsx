
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';

import { loginUser, registerUser } from '../services/authService';
import { useAuthStore } from '../store/authStore';

import './AuthPage.css';

function AuthPage() {
    const navigate = useNavigate();
    const login = useAuthStore((state) => state.login);

    const [mode, setMode] = useState<'login' | 'register'>('login');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [loading, setLoading] = useState(false);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        setError('');
        setNotice('');
        setLoading(true);

        try {
            if (mode === 'register') {
                const result = await registerUser(email, password);

                setNotice(result.message || 'Account created successfully.');
                setMode('login');
                setPassword('');
            } else {
                const result = await loginUser(email, password);

                login(result.userId, result.email, result.token);

                navigate('/sessions');
            }
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Something went wrong. Please try again.'
            );
        } finally {
            setLoading(false);
        }
    }

    function changeMode(newMode: 'login' | 'register') {
        setMode(newMode);
        setError('');
        setNotice('');
        setPassword('');
    }

    return (
        <div className="auth-page">
            <div className="auth-brand">
                <div className="auth-brand-icon">S</div>
                <span>SYNCORA</span>
            </div>

            <div className="auth-card">
                <div className="auth-icon">
                    <ShieldCheck size={25} />
                </div>

                <h1>
                    {mode === 'login'
                        ? 'Welcome back'
                        : 'Create your account'}
                </h1>

                <p className="auth-subtitle">
                    {mode === 'login'
                        ? 'Sign in to continue where you left off.'
                        : 'Start saving and synchronizing your workflow.'}
                </p>

                <form onSubmit={handleSubmit}>
                    <label htmlFor="auth-email">Email address</label>

                    <input
                        id="auth-email"
                        type="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        required
                    />

                    <label htmlFor="auth-password">Password</label>

                    <input
                        id="auth-password"
                        type="password"
                        placeholder="Enter your password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        minLength={mode === 'register' ? 8 : undefined}
                        required
                    />

                    {error && (
                        <div className="auth-error" role="alert">
                            {error}
                        </div>
                    )}

                    {notice && (
                        <div className="auth-success" role="status">
                            {notice}
                        </div>
                    )}

                    <button
                        type="submit"
                        className="auth-submit"
                        disabled={loading}
                    >
                        {loading
                            ? 'Please wait...'
                            : mode === 'login'
                                ? 'Sign in'
                                : 'Create account'}

                        {!loading && <ArrowRight size={18} />}
                    </button>
                </form>

                <div className="auth-switch">
                    {mode === 'login' ? (
                        <>
                            Don't have an account?{' '}
                            <button
                                type="button"
                                onClick={() => changeMode('register')}
                            >
                                Create account
                            </button>
                        </>
                    ) : (
                        <>
                            Already have an account?{' '}
                            <button
                                type="button"
                                onClick={() => changeMode('login')}
                            >
                                Sign in
                            </button>
                        </>
                    )}
                </div>
            </div>

            <p className="auth-footer">
                Your workspace. Your progress. Always remembered.
            </p>
        </div>
    );
}

export default AuthPage;
