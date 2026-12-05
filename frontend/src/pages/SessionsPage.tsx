
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Plus,
    FolderOpen,
    Clock,
    LogOut,
    RefreshCw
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

function formatActivityTime(dateString?: string) {
    if (!dateString) {
        return 'Activity time unavailable';
    }

    return new Date(dateString).toLocaleString();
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

    return (
        <div style={{
            minHeight: '100vh',
            background: '#f5f7fb',
            fontFamily: 'inherit'
        }}>
            <header style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '20px 7%',
                background: '#ffffff',
                borderBottom: '1px solid #e5e9f1'
            }}>
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    fontWeight: 800,
                    fontSize: '20px',
                    color: '#172033'
                }}>
                    <div style={{
                        width: '36px',
                        height: '36px',
                        display: 'grid',
                        placeItems: 'center',
                        borderRadius: '10px',
                        background: '#243b70',
                        color: '#ffffff'
                    }}>
                        S
                    </div>
                    SYNCORA
                </div>

                <button
                    onClick={handleLogout}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '10px 15px',
                        border: '1px solid #dce2ed',
                        borderRadius: '8px',
                        background: '#ffffff',
                        color: '#34405a',
                        cursor: 'pointer'
                    }}
                >
                    <LogOut size={16} />
                    Log out
                </button>
            </header>

            <main style={{
                maxWidth: '1050px',
                margin: '0 auto',
                padding: '55px 25px'
            }}>
                <div style={{ marginBottom: '35px' }}>
                    <p style={{
                        color: '#5576c5',
                        fontSize: '13px',
                        fontWeight: 700,
                        letterSpacing: '1px'
                    }}>
                        YOUR WORKSPACE
                    </p>

                    <h1 style={{
                        color: '#172033',
                        fontSize: '32px',
                        margin: '8px 0'
                    }}>
                        Welcome back!
                    </h1>

                    <p style={{ color: '#778197' }}>
                        {email}
                    </p>
                </div>

                <section style={{
                    padding: '25px',
                    background: '#ffffff',
                    border: '1px solid #e5e9f1',
                    borderRadius: '14px',
                    marginBottom: '35px'
                }}>
                    <h2 style={{
                        marginTop: 0,
                        color: '#172033',
                        fontSize: '19px'
                    }}>
                        Create a new workspace
                    </h2>

                    <form
                        onSubmit={handleCreateSession}
                        style={{
                            display: 'flex',
                            gap: '12px',
                            flexWrap: 'wrap'
                        }}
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
                            style={{
                                flex: '1',
                                minWidth: '200px',
                                padding: '13px',
                                border: '1px solid #dce2ed',
                                borderRadius: '8px',
                                fontSize: '14px'
                            }}
                        />

                        <button
                            type="submit"
                            disabled={creating}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                                padding: '13px 20px',
                                border: 'none',
                                borderRadius: '8px',
                                background: '#243b70',
                                color: '#ffffff',
                                cursor: 'pointer'
                            }}
                        >
                            <Plus size={17} />
                            {creating ? 'Creating...' : 'Create workspace'}
                        </button>
                    </form>
                </section>

                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '18px'
                }}>
                    <h2 style={{
                        color: '#172033',
                        fontSize: '20px'
                    }}>
                        Your workspaces
                    </h2>

                    <button
                        onClick={() => void loadSessions()}
                        disabled={loading}
                        title="Refresh workspaces"
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '7px',
                            padding: '9px 12px',
                            border: '1px solid #dce2ed',
                            borderRadius: '8px',
                            background: '#ffffff',
                            cursor: 'pointer',
                            color: '#34405a'
                        }}
                    >
                        <RefreshCw size={15} />
                        Refresh
                    </button>
                </div>

                {error && (
                    <p style={{
                        padding: '12px',
                        borderRadius: '8px',
                        background: '#fff0f0',
                        color: '#b42318'
                    }}>
                        {error}
                    </p>
                )}

                {sessions.length > 0 && (
                    <section style={{
                        padding: '25px',
                        marginBottom: '25px',
                        background: '#ffffff',
                        border: '1px solid #dce5f7',
                        borderRadius: '14px'
                    }}>
                        <h2 style={{
                            marginTop: 0,
                            color: '#172033',
                            fontSize: '20px'
                        }}>
                            Continue where you left off
                        </h2>

                        {recoveryLoading ? (
                            <p style={{ color: '#778197' }}>
                                Recovering your latest workspace...
                            </p>
                        ) : latestRecovery ? (
                            <>
                                <h3 style={{ color: '#34405a' }}>
                                    {sessions[0].sessionName}
                                </h3>

                                <p style={{ color: '#778197' }}>
                                    Last active: {formatActivityTime(sessions[0].updatedAt)}
                                </p>

                                <p style={{ color: '#34405a' }}>
                                    Active tab: {latestRecovery.activeTab}
                                </p>

                                <p style={{ color: '#34405a' }}>
                                    Workflow step: {latestRecovery.workflowStep}
                                </p>

                                <p style={{ color: '#34405a' }}>
                                    Last event device: {
                                        latestRecovery.lastDeviceId
                                            ? latestRecovery.lastDeviceId.substring(0, 8) + '...'
                                            : 'Not available'
                                    }
                                </p>

                                <p style={{ color: '#778197' }}>
                                    Unsaved note preview:
                                </p>

                                <div style={{
                                    padding: '12px',
                                    background: '#f5f7fb',
                                    borderRadius: '8px',
                                    color: '#34405a',
                                    whiteSpace: 'pre-wrap',
                                    overflowWrap: 'anywhere'
                                }}>
                                    {latestRecovery.unsavedText
                                        ? latestRecovery.unsavedText.substring(0, 180)
                                        : 'No unsaved notes.'}
                                </div>

                                <button
                                    onClick={() =>
                                        navigate(`/workspace/${sessions[0].sessionId}`)
                                    }
                                    style={{
                                        marginTop: '18px',
                                        padding: '12px 20px',
                                        border: 'none',
                                        borderRadius: '8px',
                                        background: '#243b70',
                                        color: '#ffffff',
                                        fontWeight: 600,
                                        cursor: 'pointer'
                                    }}
                                >
                                    Resume workspace
                                </button>
                            </>
                        ) : (
                            <p style={{ color: '#778197' }}>
                                Recovery preview is currently unavailable.
                            </p>
                        )}
                    </section>
                )}

                {loading ? (
                    <p style={{ color: '#778197' }}>
                        Loading your workspaces...
                    </p>
                ) : sessions.length === 0 ? (
                    <div style={{
                        padding: '45px 20px',
                        textAlign: 'center',
                        background: '#ffffff',
                        border: '1px dashed #ccd4e2',
                        borderRadius: '14px'
                    }}>
                        <FolderOpen
                            size={35}
                            color="#8b9bb8"
                        />

                        <h3 style={{ color: '#34405a' }}>
                            No workspaces yet
                        </h3>

                        <p style={{ color: '#778197' }}>
                            Create your first workspace to get started.
                        </p>
                    </div>
                ) : (
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns:
                            'repeat(auto-fill, minmax(260px, 1fr))',
                        gap: '18px'
                    }}>
                        {sessions.map((session) => (
                            <article
                                key={session.sessionId}
                                style={{
                                    padding: '22px',
                                    background: '#ffffff',
                                    border: '1px solid #e5e9f1',
                                    borderRadius: '12px'
                                }}
                            >
                                <FolderOpen
                                    size={25}
                                    color="#5576c5"
                                />

                                <h3 style={{
                                    color: '#172033',
                                    marginBottom: '8px'
                                }}>
                                    {session.sessionName}
                                </h3>

                                <p style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '7px',
                                    color: '#778197',
                                    fontSize: '12px'
                                }}>
                                    <Clock size={14} />
                                    Last active:{' '}
                                    {formatActivityTime(session.updatedAt)}
                                </p>

                                <button
                                    onClick={() =>
                                        navigate(
                                            `/workspace/${session.sessionId}`
                                        )
                                    }
                                    style={{
                                        width: '100%',
                                        padding: '11px',
                                        marginTop: '12px',
                                        border: 'none',
                                        borderRadius: '8px',
                                        background: '#edf2ff',
                                        color: '#3157a5',
                                        fontWeight: 600,
                                        cursor: 'pointer'
                                    }}
                                >
                                    Open workspace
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
