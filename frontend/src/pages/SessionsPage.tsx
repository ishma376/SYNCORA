
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Plus,
    FolderOpen,
    Clock,
    LogOut,
    RefreshCw,
    ArrowRight,
    CirclePlay,
    Layers
} from 'lucide-react';

import {
    createWorkspaceSession,
    getWorkspaceSessions,
    type WorkspaceSession
} from '../services/sessionService';

import {
    createInitialWorkspaceSnapshot,
    restoreWorkspaceSessionWithSequence
} from '../services/workspaceRecoveryApi';

import { useAuthStore } from '../store/authStore';
import { Asterisk, BrandLogo } from '../components/BrandMark';

import './SessionsPage.css';

function formatActivityTime(dateString?: string) {
    if (!dateString) {
        return 'Activity time unavailable';
    }

    return new Date(dateString).toLocaleString();
}

function describeResume(r: RecoveryPreview): string {
    const area =
        r.activeTab === 'dashboard' ? 'the dashboard'
        : r.activeTab === 'reports' ? 'the reports'
        : 'your notes';

    const unsaved = r.unsavedText.trim().length > 0
        ? `with ${r.unsavedText.trim().length} characters of unsaved work`
        : 'with no unsaved work';

    return `You were editing ${area}, at workflow Step ${r.workflowStep}, ${unsaved}.`;
}

interface RecoveryPreview {
    activeTab: string;
    workflowStep: number;
    unsavedText: string;
    lastDeviceId: string | null;
}

function SessionsPage() {
    const navigate = useNavigate();

    const token = useAuthStore((state) => state.token);
    const email = useAuthStore((state) => state.email);
    const logout = useAuthStore((state) => state.logout);

    const [sessions, setSessions] = useState<WorkspaceSession[]>([]);
    const [sessionName, setSessionName] = useState('');
    const [loading, setLoading] = useState(true);
    const [creating, setCreating] = useState(false);
    const [error, setError] = useState('');
    const [latestRecovery, setLatestRecovery] =
        useState<RecoveryPreview | null>(null);

    const [recoveryLoading, setRecoveryLoading] = useState(false);

    async function loadLatestRecovery(
        sessionList: WorkspaceSession[]
    ) {
        if (!token || sessionList.length === 0) {
            setLatestRecovery(null);
            return;
        }

        try {
            setRecoveryLoading(true);

            // The backend returns sessions in recent-activity order.
            const latestSession = sessionList[0];

            const result = await restoreWorkspaceSessionWithSequence(
                token,
                latestSession.sessionId
            );

            setLatestRecovery({
                activeTab: result.workspace.activeTab,
                workflowStep: result.workspace.workflowStep,
                unsavedText: result.workspace.unsavedText,
                lastDeviceId: result.lastDeviceId
            });

        } catch (err) {
            console.error('Could not load recovery preview:', err);
            setLatestRecovery(null);

        } finally {
            setRecoveryLoading(false);
        }
    }

    async function loadSessions() {
        if (!token) return;

        try {
            setLoading(true);
            setError('');

            const result = await getWorkspaceSessions(token);
            setSessions(result);
            await loadLatestRecovery(result);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Could not load workspace sessions.'
            );
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        if (!token) {
            navigate('/auth');
            return;
        }

        void loadSessions();
    }, [token, navigate]);

    async function handleCreateSession(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        if (!token || !sessionName.trim()) return;

        try {
            setCreating(true);
            setError('');

            const createdSession = await createWorkspaceSession(
                token,
                sessionName.trim()
            );

            await createInitialWorkspaceSnapshot(
                token,
                createdSession.sessionId,
                createdSession.sessionName
            );

            setSessionName('');

            await loadSessions();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Could not create workspace session.'
            );
        } finally {
            setCreating(false);
        }
    }

    function handleLogout() {
        logout();
        navigate('/');
    }

    const cardThemes = ['purple', 'orange', 'lilac', 'yellow'];

    return (
        <div className="sessions-page">
            <header className="sessions-header">
                <BrandLogo tone="light" />

                <div className="sessions-user">
                    <span className="sessions-avatar">
                        {email?.charAt(0).toUpperCase() || 'U'}
                    </span>
                    <span className="sessions-email">{email}</span>
                    <button
                        className="sy-btn sy-btn--yellow sy-btn--sm"
                        onClick={handleLogout}
                    >
                        <LogOut size={15} />
                        Log out
                    </button>
                </div>
            </header>

            <main className="sessions-main">
                {/* ---------- Welcome banner ---------- */}
                <section className="sessions-hero">
                    <Asterisk className="sessions-hero-star" size={150} />
                    <p className="sessions-eyebrow">YOUR WORKSPACE</p>
                    <h1>Welcome back!</h1>
                    <p className="sessions-hero-sub">
                        Resume a workspace or start a brand new one.
                    </p>
                </section>

                <div className="sessions-grid-top">
                    {/* ---------- Create workspace ---------- */}
                    <section className="sessions-card create-card">
                        <div className="card-title-row">
                            <span className="card-icon orange"><Plus size={20} /></span>
                            <h2>Create a new workspace</h2>
                        </div>

                        <form
                            className="create-form"
                            onSubmit={handleCreateSession}
                        >
                            <input
                                type="text"
                                placeholder="Enter workspace name"
                                value={sessionName}
                                onChange={(event) =>
                                    setSessionName(event.target.value)
                                }
                                maxLength={150}
                                required
                            />

                            <button
                                type="submit"
                                className="sy-btn"
                                disabled={creating}
                            >
                                <Plus size={17} />
                                {creating ? 'Creating...' : 'Create workspace'}
                            </button>
                        </form>
                    </section>

                    {/* ---------- Resume ---------- */}
                    {sessions.length > 0 && (
                        <section className="sessions-card resume-card">
                            <div className="card-title-row">
                                <span className="card-icon yellow"><CirclePlay size={20} /></span>
                                <h2>Continue where you left off</h2>
                            </div>

                            {recoveryLoading ? (
                                <p className="muted">
                                    Recovering your latest workspace...
                                </p>
                            ) : latestRecovery ? (
                                <>
                                    <h3 className="resume-name">
                                        {sessions[0].sessionName}
                                    </h3>

                                    <p className="resume-time">
                                        <Clock size={14} />
                                        Last active: {formatActivityTime(sessions[0].updatedAt)}
                                    </p>

                                    <p className="resume-sentence">
                                        {describeResume(latestRecovery)}
                                    </p>

                                    <div className="resume-facts">
                                        <div>
                                            <span>Active tab</span>
                                            <strong>{latestRecovery.activeTab}</strong>
                                        </div>
                                        <div>
                                            <span>Workflow step</span>
                                            <strong>{latestRecovery.workflowStep}</strong>
                                        </div>
                                        <div>
                                            <span>Last device</span>
                                            <strong>
                                                {latestRecovery.lastDeviceId
                                                    ? latestRecovery.lastDeviceId.substring(0, 8) + '...'
                                                    : 'Not available'}
                                            </strong>
                                        </div>
                                    </div>

                                    <p className="resume-note-label">
                                        Unsaved note preview
                                    </p>

                                    <div className="resume-note">
                                        {latestRecovery.unsavedText
                                            ? latestRecovery.unsavedText.substring(0, 180)
                                            : 'No unsaved notes.'}
                                    </div>

                                    <button
                                        className="sy-btn sy-btn--lg"
                                        onClick={() =>
                                            navigate(`/workspace/${sessions[0].sessionId}`)
                                        }
                                    >
                                        Resume workspace <ArrowRight size={18} />
                                    </button>
                                </>
                            ) : (
                                <p className="muted">
                                    Recovery preview is currently unavailable.
                                </p>
                            )}
                        </section>
                    )}
                </div>

                {/* ---------- List ---------- */}
                <div className="list-heading">
                    <h2><Layers size={22} /> Your workspaces</h2>

                    <button
                        className="sy-btn sy-btn--white sy-btn--sm"
                        onClick={() => void loadSessions()}
                        disabled={loading}
                        title="Refresh workspaces"
                    >
                        <RefreshCw size={15} />
                        Refresh
                    </button>
                </div>

                {error && <p className="sessions-error">{error}</p>}

                {loading ? (
                    <p className="muted">Loading your workspaces...</p>
                ) : sessions.length === 0 ? (
                    <div className="sessions-empty">
                        <FolderOpen size={38} />
                        <h3>No workspaces yet</h3>
                        <p>Create your first workspace to get started.</p>
                    </div>
                ) : (
                    <div className="session-grid">
                        {sessions.map((session, index) => (
                            <article
                                key={session.sessionId}
                                className={`session-card theme-${cardThemes[index % cardThemes.length]}`}
                            >
                                <span className="session-folder">
                                    <FolderOpen size={22} />
                                </span>

                                <h3>{session.sessionName}</h3>

                                <p className="session-time">
                                    <Clock size={14} />
                                    Last active:{' '}
                                    {formatActivityTime(session.updatedAt)}
                                </p>

                                <button
                                    className="sy-btn sy-btn--purple sy-btn--block"
                                    onClick={() =>
                                        navigate(`/workspace/${session.sessionId}`)
                                    }
                                >
                                    Open workspace <ArrowRight size={16} />
                                </button>
                            </article>
                        ))}
                    </div>
                )}
            </main>
        </div>
    );
}

export default SessionsPage;
