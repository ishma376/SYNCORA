
import { useEffect, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import { useNavigate, useParams } from 'react-router-dom';
import {
    LayoutDashboard,
    FileText,
    ChartColumn,
    RefreshCw,
    LogOut,
    ChevronRight,
    Wifi,
    Save
} from 'lucide-react';

import { useAuthStore } from '../store/authStore';
import {
    restoreWorkspaceSessionWithSequence,
    fetchMissingWorkspaceEvents
} from '../services/workspaceRecoveryApi';
import { getOrRegisterDevice } from '../services/deviceService';
import {
    subscribeToSyncConfirmations,
    queueWorkspaceEvent,
    replayPendingEvents
} from '../services/offlineSyncManager';
import './WorkspacePage.css';

type WorkspaceTab = 'dashboard' | 'reports' | 'notes';

function WorkspacePage() {
    const navigate = useNavigate();
    const { sessionId } = useParams();

    const email = useAuthStore((state) => state.email);
    const logout = useAuthStore((state) => state.logout);
    const token = useAuthStore((state) => state.token);
    const userId = useAuthStore((state) => state.userId);

    const [activeTab, setActiveTab] =
        useState<WorkspaceTab>('dashboard');

    const [workflowStep, setWorkflowStep] = useState(1);

    const [unsavedText, setUnsavedText] = useState('');

    const currentWorkspaceStateRef = useRef({
        activeTab,
        workflowStep,
        unsavedText
    });

    currentWorkspaceStateRef.current = {
        activeTab,
        workflowStep,
        unsavedText
    };

    const [isRestoring, setIsRestoring] = useState(true);
    const [deviceId, setDeviceId] = useState<string | null>(null);
    const lastSavedState = useRef<string | null>(null);
    const lastSequenceNumberRef = useRef(0);
    const incomingEventsBufferRef = useRef(
        new Map<number, {
            eventId: string;
            eventType: string;
            eventData: string;
            sequenceNumber: number;
        }>()
    );
    const stompClientRef = useRef<Client | null>(null);

    const processIncomingWorkspaceEvent = (incomingEvent: {
        eventId: string;
        eventType: string;
        eventData: string;
        sequenceNumber: number;
    }) => {
        const lastSequence = lastSequenceNumberRef.current;

        // Ignore events that have already been processed.
        if (incomingEvent.sequenceNumber <= lastSequence) {
            return;
        }

        // Store the event until it is its turn to be processed.
        incomingEventsBufferRef.current.set(
            incomingEvent.sequenceNumber,
            incomingEvent
        );

        // Process only consecutive events.
        while (
            incomingEventsBufferRef.current.has(
                lastSequenceNumberRef.current + 1
            )
        ) {
            const nextSequence = lastSequenceNumberRef.current + 1;

            const nextEvent =
                incomingEventsBufferRef.current.get(nextSequence);

            if (!nextEvent) break;

            try {
                if (nextEvent.eventType === 'WORKSPACE_UPDATED') {
                    const changes = JSON.parse(nextEvent.eventData);

                    const updatedState = {
                        ...currentWorkspaceStateRef.current,
                        ...changes
                    };

                    currentWorkspaceStateRef.current = updatedState;

                    if (
                        ['dashboard', 'reports', 'notes'].includes(
                            updatedState.activeTab
                        )
                    ) {
                        setActiveTab(updatedState.activeTab as WorkspaceTab);
                    }

                    setWorkflowStep(updatedState.workflowStep);
                    setUnsavedText(updatedState.unsavedText);

                    lastSavedState.current = JSON.stringify(updatedState);
                }
            } catch (error) {
                console.error(
                    'Could not apply workspace event:',
                    error
                );
            }

            // Advance the sequence even if an event cannot be applied.
            lastSequenceNumberRef.current = nextSequence;

            incomingEventsBufferRef.current.delete(nextSequence);
        }
    };

    useEffect(() => {
        if (!token || !sessionId) return;

        let cancelled = false;

        async function restoreWorkspace() {
            try {
                setIsRestoring(true);

                const recoveryResult = await restoreWorkspaceSessionWithSequence(token!, sessionId!);
                const restoredState = recoveryResult.workspace;
                lastSequenceNumberRef.current = recoveryResult.lastSequenceNumber;

                if (cancelled) return;

                const validTabs: WorkspaceTab[] = [
                    'dashboard',
                    'reports',
                    'notes'
                ];

                if (validTabs.includes(
                    restoredState.activeTab as WorkspaceTab
                )) {
                    setActiveTab(
                        restoredState.activeTab as WorkspaceTab
                    );
                }

                setWorkflowStep(restoredState.workflowStep);
                setUnsavedText(restoredState.unsavedText);

                lastSavedState.current = JSON.stringify({
                    activeTab: restoredState.activeTab,
                    workflowStep: restoredState.workflowStep,
                    unsavedText: restoredState.unsavedText
                });

                console.log('Workspace restored:', restoredState);

            } catch (error) {
                console.error('Workspace restoration failed:', error);
            } finally {
                if (!cancelled) {
                    setIsRestoring(false);
                }
            }
        }

        void restoreWorkspace();

        return () => {
            cancelled = true;
        };
    }, [token, sessionId]);

    useEffect(() => {
        if (isRestoring || !token || !userId) return;

        let cancelled = false;

        async function registerBrowserDevice() {
            try {
                const registeredDeviceId = await getOrRegisterDevice(
                    token!,
                    userId!
                );

                if (!cancelled) {
                    setDeviceId(registeredDeviceId);
                    console.log('Browser device registered:', registeredDeviceId);
                }
            } catch (error) {
                console.error('Device registration failed:', error);
            }
        }

        void registerBrowserDevice();

        return () => {
            cancelled = true;
        };
    }, [isRestoring, token, userId]);

    useEffect(() => {
        console.log('Auto-save effect check:', {
            isRestoring,
            hasToken: Boolean(token),
            hasSessionId: Boolean(sessionId),
            hasDeviceId: Boolean(deviceId),
            hasLastSavedState: Boolean(lastSavedState.current)
        });

        if (
            isRestoring ||
            !token ||
            !sessionId ||
            !deviceId
        ) {
            return;
        }

        const client = new Client({
            brokerURL: 'ws://localhost:8080/ws',

            connectHeaders: {
                Authorization: 'Bearer ' + token
            },

            reconnectDelay: 5000,

            onConnect: async () => {
                const recoveryStartSequence = lastSequenceNumberRef.current;
                console.log(
                    'Recovery starting sequence:',
                    recoveryStartSequence
                );

                console.log('SYNCORA WebSocket connected.');

                // Listen for server confirmations.
                subscribeToSyncConfirmations(client);

                // Listen for workspace changes from other devices.
                client.subscribe(
                    '/topic/sessions/' + sessionId,
                    (message) => {
                        try {
                            const event = JSON.parse(message.body);
                            processIncomingWorkspaceEvent({
                                eventId: event.eventId,
                                eventType: event.eventType,
                                eventData: event.eventData,
                                sequenceNumber: event.sequenceNumber
                            });
                        } catch (error) {
                            console.error(
                                'Could not process synchronized workspace event:',
                                error
                            );
                        }
                    }
                );

                // Send locally queued events after connecting.
                try {
                    // First download events missed while this device was disconnected.
                    const missingEvents = await fetchMissingWorkspaceEvents(
                        token!,
                        sessionId!,
                        recoveryStartSequence
                    );

                    console.log(
                        'Missed events downloaded:',
                        missingEvents.length
                    );

                    // Process downloaded events in sequence order.
                    for (const event of missingEvents) {
                        processIncomingWorkspaceEvent(event);
                    }

                    // Then replay this device's locally saved offline events.
                    await replayPendingEvents(client);

                } catch (error) {
                    console.error(
                        'Missed-event recovery failed:',
                        error
                    );
                }
            },

            onStompError: (frame) => {
                console.error(
                    'SYNCORA STOMP error:',
                    frame.headers['message']
                );
            },

            onWebSocketError: (error) => {
                console.error('SYNCORA WebSocket error:', error);
            },

            onWebSocketClose: () => {
                console.log('SYNCORA offline. Reconnecting...');
            }
        });

        stompClientRef.current = client;
        client.activate();

        return () => {
            stompClientRef.current = null;
            void client.deactivate();
        };

    }, [isRestoring, token, sessionId, deviceId]);

    useEffect(() => {
        if (
            isRestoring ||
            !token ||
            !sessionId ||
            !deviceId ||
            !lastSavedState.current
        ) {
            return;
        }

        const currentState = {
            activeTab,
            workflowStep,
            unsavedText
        };

        const currentStateJSON = JSON.stringify(currentState);

        // Don't save if nothing has changed.
        if (currentStateJSON === lastSavedState.current) {
            return;
        }

        // Wait until the user pauses before saving.
        const timeoutId = window.setTimeout(async () => {
            try {
                const client = stompClientRef.current;

                if (!client) {
                    throw new Error('WebSocket client is not initialized.');
                }

                await queueWorkspaceEvent(client, {
                    sessionId,
                    deviceId,
                    eventType: 'WORKSPACE_UPDATED',
                    eventData: currentStateJSON
                });

                lastSavedState.current = currentStateJSON;

                console.log('Workspace event queued successfully.');
            } catch (error) {
                console.error('Workspace event saving failed:', error);
            }
        }, 700);

        return () => {
            window.clearTimeout(timeoutId);
        };
    }, [
        activeTab,
        workflowStep,
        unsavedText,
        isRestoring,
        token,
        sessionId,
        deviceId
    ]);

    if (!token || !sessionId) {
        navigate('/auth');
        return null;
    }

    function handleLogout() {
        logout();
        navigate('/');
    }

    return (
        <div className="workspace-page" aria-busy={isRestoring}>

            {/* Sidebar */}
            <aside className="workspace-sidebar">

                <div className="workspace-logo">
                    <div className="workspace-logo-icon">S</div>
                    <span>SYNCORA</span>
                </div>

                <p className="sidebar-label">WORKSPACE</p>

                <button
                    className={`sidebar-link ${
                        activeTab === 'dashboard' ? 'active' : ''
                    }`}
                    onClick={() => setActiveTab('dashboard')}
                >
                    <LayoutDashboard size={19} />
                    Dashboard
                </button>

                <button
                    className={`sidebar-link ${
                        activeTab === 'reports' ? 'active' : ''
                    }`}
                    onClick={() => setActiveTab('reports')}
                >
                    <ChartColumn size={19} />
                    Reports
                </button>

                <button
                    className={`sidebar-link ${
                        activeTab === 'notes' ? 'active' : ''
                    }`}
                    onClick={() => setActiveTab('notes')}
                >
                    <FileText size={19} />
                    Notes
                </button>

                <div className="sidebar-bottom">
                    <div className="sidebar-user">
                        <div className="user-avatar">
                            {email?.charAt(0).toUpperCase() || 'U'}
                        </div>

                        <div className="user-details">
                            <strong>My Account</strong>
                            <small>{email}</small>
                        </div>
                    </div>

                    <button
                        className="sidebar-logout"
                        onClick={handleLogout}
                    >
                        <LogOut size={17} />
                        Log out
                    </button>
                </div>

            </aside>

            {/* Main workspace */}
            <main className="workspace-main">

                <header className="workspace-header">
                    <div>
                        <p className="workspace-breadcrumb">
                            My Workspaces <ChevronRight size={14} /> Workspace
                        </p>

                        <h1>My Workspace</h1>
                    </div>

                    <div className="workspace-status">
                        <span className="workspace-status-dot"></span>
                        <Wifi size={16} />
                        Online
                    </div>
                </header>

                <section className="workspace-content">

                    {activeTab === 'dashboard' && (
                        <>
                            <div className="workspace-heading">
                                <div>
                                    <h2>Workspace Overview</h2>
                                    <p>
                                        Welcome back! Continue where you left off.
                                    </p>
                                </div>

                                <span className="workspace-session-label">
                                    Active Session
                                </span>
                            </div>

                            <div className="workspace-stats">

                                <article className="workspace-stat-card">
                                    <span>Active Projects</span>
                                    <strong>03</strong>
                                    <small>Your ongoing work</small>
                                </article>

                                <article className="workspace-stat-card">
                                    <span>Workflow Progress</span>
                                    <strong>
                                        {Math.round((workflowStep / 3) * 100)}%
                                    </strong>
                                    <small>Current workflow</small>
                                </article>

                                <article className="workspace-stat-card">
                                    <span>Current Tab</span>
                                    <strong>01</strong>
                                    <small>Dashboard selected</small>
                                </article>

                            </div>

                            <section className="workspace-panel">
                                <h3>My Workflow</h3>

                                <p>
                                    Move between steps. SYNCORA will later
                                    capture your exact progress.
                                </p>

                                <div className="workflow-steps">

                                    {[1, 2, 3].map((step) => (
                                        <button
                                            key={step}
                                            className={`workflow-step ${
                                                workflowStep === step
                                                    ? 'selected'
                                                    : ''
                                            } ${
                                                workflowStep > step
                                                    ? 'completed'
                                                    : ''
                                            }`}
                                            onClick={() =>
                                                setWorkflowStep(step)
                                            }
                                        >
                                            <span>{step}</span>
                                            Step {step}
                                        </button>
                                    ))}

                                </div>

                                <p className="workflow-current">
                                    You are currently on Step {workflowStep}.
                                </p>
                            </section>
                        </>
                    )}

                    {activeTab === 'reports' && (
                        <section className="workspace-panel">
                            <h2>Reports</h2>
                            <p>
                                Your workspace reports will appear here.
                            </p>

                            <div className="empty-workspace">
                                <ChartColumn size={35} />
                                <h3>No reports yet</h3>
                                <p>
                                    This area will contain your reports and
                                    dashboard visualizations.
                                </p>
                            </div>
                        </section>
                    )}

                    {activeTab === 'notes' && (
                        <section className="workspace-panel">
                            <div className="notes-heading">
                                <div>
                                    <h2>Workspace Notes</h2>
                                    <p>
                                        Write something and leave it unfinished.
                                    </p>
                                </div>

                                <span className="unsaved-indicator">
                                    Unsaved changes
                                </span>
                            </div>

                            <textarea
                                className="workspace-notes"
                                value={unsavedText}
                                onChange={(event) =>
                                    setUnsavedText(event.target.value)
                                }
                                placeholder="Write your notes here..."
                            />

                            <p className="notes-hint">
                                <Save size={15} />
                                Your text is currently held in this page's
                                local state. Persistent saving comes next.
                            </p>
                        </section>
                    )}

                </section>

                <footer className="workspace-footer">
                    <RefreshCw size={14} />
                    SYNCORA — Never lose your workflow.
                </footer>

            </main>
        </div>
    );
}

export default WorkspacePage;
