import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    ArrowRight,
    ArrowLeft,
    ShieldCheck,
    Mail,
    Lock,
    RefreshCw,
    Clock,
    Smartphone
} from 'lucide-react';

import { loginUser, registerUser } from '../services/authService';
import { useAuthStore } from '../store/authStore';
import { Asterisk, BrandLogo } from '../components/BrandMark';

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
            {/* ---------- Brand showcase ---------- */}
            <aside className="auth-showcase">
                <BrandLogo tone="light" />

                <Asterisk className="auth-star" size={190} />

                <div className="auth-showcase-copy">
                    <h2>
                        Pick up exactly <span>where you stopped.</span>
                    </h2>
                    <p>
                        SYNCORA remembers your workspace, saves your progress
                        and brings it back on any device.
                    </p>
                </div>

                <div className="auth-stack" aria-hidden="true">
                    <div className="auth-chip chip-1">
                        <span className="chip-icon orange"><RefreshCw size={18} /></span>
                        <div><strong>Real-time sync</strong><small>All devices updated</small></div>
                    </div>
                    <div className="auth-chip chip-2">
                        <span className="chip-icon lilac"><Clock size={18} /></span>
                        <div><strong>Smart recovery</strong><small>Resume in one click</small></div>
                    </div>
                    <div className="auth-chip chip-3">
                        <span className="chip-icon yellow"><Smartphone size={18} /></span>
                        <div><strong>Cross-device</strong><small>Continue anywhere</small></div>
                    </div>
                </div>
            </aside>

            {/* ---------- Form ---------- */}
            <main className="auth-panel">
                <button
                    type="button"
                    className="auth-back"
                    onClick={() => navigate('/')}
                >
                    <ArrowLeft size={16} /> Back to home
                </button>

                <div className="auth-card">
                    <div className="auth-tabs" role="tablist">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={mode === 'login'}
                            className={mode === 'login' ? 'active' : ''}
                            onClick={() => changeMode('login')}
                        >
                            Sign in
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={mode === 'register'}
                            className={mode === 'register' ? 'active' : ''}
                            onClick={() => changeMode('register')}
                        >
                            Create account
                        </button>
                    </div>

                    <div className="auth-icon">
                        <ShieldCheck size={26} />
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
                        <div className="auth-field">
                            <Mail size={18} />
                            <input
                                id="auth-email"
                                type="email"
                                placeholder="you@example.com"
                                value={email}
                                onChange={(event) => setEmail(event.target.value)}
                                required
                            />
                        </div>

                        <label htmlFor="auth-password">Password</label>
                        <div className="auth-field">
                            <Lock size={18} />
                            <input
                                id="auth-password"
                                type="password"
                                placeholder="Enter your password"
                                value={password}
                                onChange={(event) => setPassword(event.target.value)}
                                minLength={mode === 'register' ? 8 : undefined}
                                required
                            />
                        </div>

                        {mode === 'register' && (
                            <p className="auth-hint">Use at least 8 characters.</p>
                        )}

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
                            className="sy-btn sy-btn--lg sy-btn--block auth-submit"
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
                                <button type="button" onClick={() => changeMode('register')}>
                                    Create account
                                </button>
                            </>
                        ) : (
                            <>
                                Already have an account?{' '}
                                <button type="button" onClick={() => changeMode('login')}>
                                    Sign in
                                </button>
                            </>
                        )}
                    </div>
                </div>

                <p className="auth-footer">
                    Your workspace. Your progress. Always remembered.
                </p>
            </main>
        </div>
    );
}

export default AuthPage;
