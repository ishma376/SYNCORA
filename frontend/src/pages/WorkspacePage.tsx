
import { useEffect, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import { useNavigate, useParams } from 'react-router-dom';
import { WS_URL } from '../config';
import {
    LayoutDashboard,
    FileText,
    ChartColumn,
    RefreshCw,
    LogOut,
    ChevronRight,
    Wifi,
    WifiOff,
    Save,
    RotateCcw
} from 'lucide-react';

import { useAuthStore } from '../store/authStore';
import {
    restoreWorkspaceSessionWithSequence,
    fetchMissingWorkspaceEvents
} from '../services/workspaceRecoveryApi';
import {
    detectWorkspaceConflicts,
    type SyncWorkspaceState
} from '../services/workspaceConflictService';
import type { WorkspaceConflict } from '../types/workspaceConflict';
import { initialWorkspaceState } from '../types/workspace';
import {
    getOrRegisterDevice,
    getDeviceAccess,
    setDeviceAccess,
    type DeviceAccessLevel
} from '../services/deviceService';
import {
    subscribeToSyncConfirmations,
    queueWorkspaceEvent,
    replayPendingEvents
} from '../services/offlineSyncManager';
import {
    saveWorkspaceRecoverySnapshot,
    getWorkspaceRecoverySnapshot
} from '../services/localWorkspaceRecoveryService';
import {
    saveWorkspaceConflicts,
    getWorkspaceConflicts
} from '../services/workspaceConflictRecoveryService';
import { clearPendingWorkspaceEvents } from '../services/offlineService';
import { evaluateCalculation } from '../services/calculationService';
import { Asterisk } from '../components/BrandMark';
import WidgetChart from '../components/WidgetChart';
import ReportsPanel from '../components/ReportsPanel';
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

    const [connectionStatus, setConnectionStatus] = useState<
        'online' | 'offline' | 'reconnecting'
    >(navigator.onLine ? 'reconnecting' : 'offline');

    const [workflowStep, setWorkflowStep] = useState(1);

    const [unsavedText, setUnsavedText] = useState('');

    const [widgets, setWidgets] = useState(
        initialWorkspaceState.widgets
    );

    const [selectedWidgetId, setSelectedWidgetId] = useState<
        string | null
    >(initialWorkspaceState.selectedWidgetId);

    const [calculations, setCalculations] = useState(
        initialWorkspaceState.calculations
    );

    const [calculationErrors, setCalculationErrors] = useState<
        Record<string, string>
    >({});

    const [workflowDraft, setWorkflowDraft] = useState(
        initialWorkspaceState.workflowDraft
    );

    const currentWorkspaceStateRef = useRef<SyncWorkspaceState>({
        activeTab,
        workflowStep,
        unsavedText,
        widgets,
        selectedWidgetId,
        calculations,
        workflowDraft
    });

    const [isUiPositionRestored, setIsUiPositionRestored] = useState(false);

    const uiPositionRef = useRef({
        scrollX: 0,
        scrollY: 0,
        focusedElementId: null as string | null,
        focusedElementScrollTop: 0,
        focusedElementSelectionStart: null as number | null,
        focusedElementSelectionEnd: null as number | null
    });

    const [isRestoring, setIsRestoring] = useState(true);
    const [isStartingFresh, setIsStartingFresh] = useState(false);
    const [deviceId, setDeviceId] = useState<string | null>(null);
    const lastSavedState = useRef<string | null>(null);
    const sharedBaselineState = useRef<SyncWorkspaceState>({
        activeTab,
        workflowStep,
        unsavedText,
        widgets,
        selectedWidgetId,
        calculations,
        workflowDraft
    });

    const [workspaceConflicts, setWorkspaceConflicts] =
        useState<WorkspaceConflict[]>([]);
    const [conflictsRestored, setConflictsRestored] = useState(false);
    const hasUnresolvedConflictsRef = useRef(false);

    const lastSequenceNumberRef = useRef(0);
    const incomingEventsBufferRef = useRef(
        new Map<number, {
            eventId: string;
            deviceId: string;
            eventType: string;
            eventData: string;
            sequenceNumber: number;
        }>()
    );
    const stompClientRef = useRef<Client | null>(null);

    // Permissions: a VIEWER device can read but not change the workspace.
    const [accessLevel, setAccessLevel] =
        useState<DeviceAccessLevel>('EDITOR');
    const isViewOnly = accessLevel === 'VIEWER';

    useEffect(() => {
        if (!token || !deviceId) return;

        let cancelled = false;

        getDeviceAccess(token, deviceId)
            .then(level => {
                if (!cancelled) setAccessLevel(level);
            })
            .catch(error => {
                console.error('Could not load device access:', error);
            });

        return () => {
            cancelled = true;
        };
    }, [token, deviceId]);

    useEffect(() => {
        currentWorkspaceStateRef.current = {
            activeTab,
            workflowStep,
            unsavedText,
            widgets,
            selectedWidgetId,
            calculations,
            workflowDraft
        };
    }, [
        activeTab,
        workflowStep,
        unsavedText,
        widgets,
        selectedWidgetId,
        calculations,
        workflowDraft
    ]);

    const processIncomingWorkspaceEvent = (incomingEvent: {
        eventId: string;
        deviceId: string;
        eventType: string;
        eventData: string;
        sequenceNumber: number;
    }) => {
        // While offline, do not apply anything the server pushes.
        // The sequence number is not advanced, so the event is
        // downloaded again by the catch-up step after reconnecting.
        if (!navigator.onLine) {
            return;
        }

        // Ignore events that have already been processed.
        if (
            incomingEvent.sequenceNumber <=
            lastSequenceNumberRef.current
        ) {
            return;
        }

        // Buffer events until they arrive in sequence.
        incomingEventsBufferRef.current.set(
            incomingEvent.sequenceNumber,
            incomingEvent
        );

        while (
            incomingEventsBufferRef.current.has(
                lastSequenceNumberRef.current + 1
            )
        ) {
            const nextSequence =
                lastSequenceNumberRef.current + 1;

            const nextEvent =
                incomingEventsBufferRef.current.get(nextSequence);

            if (!nextEvent) break;

            try {
                if (nextEvent.eventType === 'WORKSPACE_UPDATED') {
                    const parsedRemoteState = JSON.parse(
                        nextEvent.eventData
                    ) as Partial<SyncWorkspaceState>;

                    const remoteState: SyncWorkspaceState = {
                        ...sharedBaselineState.current,
                        ...parsedRemoteState
                    };

                    // Events sent by this browser update the shared baseline,
                    // but must not be treated as remote conflicts.
                    if (nextEvent.deviceId === deviceId) {
                        sharedBaselineState.current = {
                            ...remoteState
                        };
                    } else {
                        const localState: SyncWorkspaceState = {
                            ...currentWorkspaceStateRef.current
                        };

                        console.log('CONFLICT TEST STATE:', {
                            baseline: sharedBaselineState.current.unsavedText,
                            local: localState.unsavedText,
                            remote: remoteState.unsavedText,
                            localDevice: deviceId,
                            remoteDevice: nextEvent.deviceId
                        });

                        console.log('CONFLICT DETECTION DEBUG:', {
                            currentDeviceId: deviceId,
                            incomingDeviceId: nextEvent.deviceId,
                            sequenceNumber: nextEvent.sequenceNumber,
                            baselineText: sharedBaselineState.current.unsavedText,
                            localText: localState.unsavedText,
                            remoteText: remoteState.unsavedText,
                            baselineWorkflowStep: sharedBaselineState.current.workflowStep,
                            localWorkflowStep: localState.workflowStep,
                            remoteWorkflowStep: remoteState.workflowStep,
                        });

                        const result = detectWorkspaceConflicts(
                            sharedBaselineState.current,
                            localState,
                            remoteState,
                            nextEvent.deviceId,
                            nextEvent.sequenceNumber
                        );

                        sharedBaselineState.current = {
                            ...remoteState
                        };

                        const mergedActiveTab: WorkspaceTab =
                            ['dashboard', 'reports', 'notes'].includes(
                                result.mergedState.activeTab
                            )
                                ? result.mergedState.activeTab as WorkspaceTab
                                : currentWorkspaceStateRef.current.activeTab;

                        currentWorkspaceStateRef.current = {
                            ...currentWorkspaceStateRef.current,
                            ...result.mergedState,
                            activeTab: mergedActiveTab
                        };

                        setActiveTab(mergedActiveTab);

                        setWorkflowStep(
                            result.mergedState.workflowStep
                        );

                        setUnsavedText(
                            result.mergedState.unsavedText
                        );

                        setWidgets(
                            result.mergedState.widgets ??
                            currentWorkspaceStateRef.current.widgets ??
                            []
                        );

                        setSelectedWidgetId(
                            result.mergedState.selectedWidgetId ??
                            currentWorkspaceStateRef.current.selectedWidgetId ??
                            null
                        );

                        setCalculations(
                            result.mergedState.calculations ??
                            currentWorkspaceStateRef.current.calculations ??
                            []
                        );

                        setWorkflowDraft(
                            result.mergedState.workflowDraft ??
                            currentWorkspaceStateRef.current.workflowDraft ?? {
                                formData: {},
                                completedActions: []
                            }
                        );

                        if (result.conflicts.length > 0) {
                            console.log('DETECTED CONFLICTS:', result.conflicts);
                            hasUnresolvedConflictsRef.current = true;

                            console.log(
                                'CONFLICTS STORED FOR POPUP:',
                                result.conflicts.length
                            );

                            setWorkspaceConflicts(previous => {
                                const incomingFields = new Set(
                                    result.conflicts.map(conflict => conflict.field)
                                );

                                const updated = [
                                    ...previous.filter(
                                        conflict => !incomingFields.has(conflict.field)
                                    ),
                                    ...result.conflicts
                                ];

                                console.log('UPDATED CONFLICT LIST:', updated);
                                return updated;
                            });
                        }

                        lastSavedState.current = JSON.stringify(
                            remoteState
                        );
                    }
                }
                lastSequenceNumberRef.current = nextSequence;

                incomingEventsBufferRef.current.delete(nextSequence);

            } catch (error) {
                console.error(
                    'Could not apply workspace event:',
                    error
                );

                // Keep the failed event in the buffer.
                // Do not advance the sequence number.
                break;
            }
        }
    };

    useEffect(() => {
        if (!token || !sessionId || !deviceId) return;

        let cancelled = false;

        async function restoreWorkspace() {
            try {
                setIsRestoring(true);

                const recoveryResult = await restoreWorkspaceSessionWithSequence(token!, sessionId!);
                lastSequenceNumberRef.current = recoveryResult.lastSequenceNumber;

                if (cancelled) return;

                let restoredState = recoveryResult.workspace;

                // Check whether this device has a local recovery snapshot.
                const localSnapshot = await getWorkspaceRecoverySnapshot(
                    sessionId!,
                    deviceId!
                );

                if (
                    localSnapshot &&
                    localSnapshot.baseSequenceNumber ===
                        recoveryResult.lastSequenceNumber
                ) {
                    try {
                        const localState = JSON.parse(
                            localSnapshot.workspaceData
                        );

                        restoredState = {
                            ...restoredState,
                            ...localState
                        };

                        console.log('Recovered workspace from local snapshot.');
                    } catch (error) {
                        console.error(
                            'Local recovery snapshot is invalid:',
                            error
                        );
                    }
                }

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
                setWidgets(restoredState.widgets ?? []);
                setSelectedWidgetId(restoredState.selectedWidgetId ?? null);
                setCalculations(restoredState.calculations ?? []);

                setWorkflowDraft(
                    restoredState.workflowDraft ?? {
                        formData: {},
                        completedActions: []
                    }
                );

                // Keep the confirmed server state as the conflict baseline.
                const serverState = recoveryResult.workspace;

                const serverBaseline: SyncWorkspaceState = {
                    activeTab: serverState.activeTab,
                    workflowStep: serverState.workflowStep,
                    unsavedText: serverState.unsavedText,
                    widgets: serverState.widgets ?? [],
                    selectedWidgetId: serverState.selectedWidgetId ?? null,
                    calculations: serverState.calculations ?? [],
                    workflowDraft: serverState.workflowDraft ?? {
                        formData: {},
                        completedActions: []
                    }
                };

                // Keep the recovered local state as this device's working state.
                const localWorkingState: SyncWorkspaceState = {
                    activeTab: restoredState.activeTab,
                    workflowStep: restoredState.workflowStep,
                    unsavedText: restoredState.unsavedText,
                    widgets: restoredState.widgets ?? [],
                    selectedWidgetId: restoredState.selectedWidgetId ?? null,
                    calculations: restoredState.calculations ?? [],
                    workflowDraft: restoredState.workflowDraft ?? {
                        formData: {},
                        completedActions: []
                    }
                };

                sharedBaselineState.current = serverBaseline;

                currentWorkspaceStateRef.current = localWorkingState;

                // Comparing against the server state allows recovered local changes
                // to be queued by the existing automatic synchronization effect.
                lastSavedState.current = JSON.stringify(serverBaseline);

                console.log('Workspace restored:', restoredState);

            } catch (error) {
                console.error('Workspace restoration failed:', error);

                // Offline or server unreachable: rebuild from this device's own copy.
                try {
                    const localSnapshot = await getWorkspaceRecoverySnapshot(
                        sessionId!,
                        deviceId!
                    );

                    if (!cancelled && localSnapshot) {
                        const localState = JSON.parse(
                            localSnapshot.workspaceData
                        ) as SyncWorkspaceState;

                        const savedBaseline = localStorage.getItem(
                            `syncora-baseline-${sessionId}-${deviceId}`
                        );

                        const baseline: SyncWorkspaceState = savedBaseline
                            ? JSON.parse(savedBaseline)
                            : localState;

                        if (
                            ['dashboard', 'reports', 'notes'].includes(
                                localState.activeTab
                            )
                        ) {
                            setActiveTab(localState.activeTab as WorkspaceTab);
                        }

                        setWorkflowStep(localState.workflowStep);
                        setUnsavedText(localState.unsavedText);
                        setWidgets(localState.widgets ?? []);
                        setSelectedWidgetId(localState.selectedWidgetId ?? null);
                        setCalculations(localState.calculations ?? []);
                        setWorkflowDraft(
                            localState.workflowDraft ?? {
                                formData: {},
                                completedActions: []
                            }
                        );

                        lastSequenceNumberRef.current =
                            localSnapshot.baseSequenceNumber;
                        sharedBaselineState.current = baseline;
                        currentWorkspaceStateRef.current = localState;
                        lastSavedState.current = JSON.stringify(baseline);

                        console.log('Workspace restored from local copy (offline).');
                    }
                } catch (fallbackError) {
                    console.error('Local fallback failed:', fallbackError);
                }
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
    }, [token, sessionId, deviceId]);

    useEffect(() => {
        if (!token || !userId || deviceId) return;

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
    }, [token, userId, deviceId]);

    useEffect(() => {
        if (!sessionId || !deviceId || isRestoring) return;

        let cancelled = false;

        const restoreConflicts = async () => {
            try {
                const savedConflicts =
                    await getWorkspaceConflicts(sessionId, deviceId);

                if (cancelled) return;

                const validConflicts = (
                    savedConflicts as WorkspaceConflict[]
                ).filter(conflict => {
                    const field = conflict.field;

                    const currentBaseline =
                        sharedBaselineState.current[field];

                    const currentLocal =
                        currentWorkspaceStateRef.current[field];

                    // A saved conflict is valid only if its original
                    // local and remote values still match current state.
                    return (
                        JSON.stringify(currentBaseline) ===
                            JSON.stringify(conflict.serverValue) &&
                        JSON.stringify(currentLocal) ===
                            JSON.stringify(conflict.localValue) &&
                        JSON.stringify(currentLocal) !==
                            JSON.stringify(currentBaseline)
                    );
                });

                setWorkspaceConflicts(validConflicts);

                hasUnresolvedConflictsRef.current =
                    validConflicts.length > 0;

                if (validConflicts.length > 0) {
                    console.log('Valid unresolved conflicts restored.');
                } else if (savedConflicts.length > 0) {
                    console.log('Stale workspace conflicts discarded.');
                }
            } catch (error) {
                console.error(
                    'Could not restore workspace conflicts:',
                    error
                );
            } finally {
                if (!cancelled) {
                    setConflictsRestored(true);
                }
            }
        };

        setConflictsRestored(false);
        void restoreConflicts();

        return () => {
            cancelled = true;
        };
    }, [sessionId, deviceId, isRestoring]);

    useEffect(() => {
        if (!sessionId || !deviceId || !conflictsRestored) return;

        saveWorkspaceConflicts(
            sessionId,
            deviceId,
            workspaceConflicts
        ).catch(error => {
            console.error('Could not save workspace conflicts:', error);
        });
    }, [sessionId, deviceId, conflictsRestored, workspaceConflicts]);

    useEffect(() => {
        if (!sessionId || !deviceId || isRestoring) {
            return;
        }

        const storageKey = `syncora-ui-position-${sessionId}-${deviceId}`;

        const savedPosition = localStorage.getItem(storageKey);

        if (savedPosition) {
            try {
                const position = JSON.parse(savedPosition);

                uiPositionRef.current = {
                    scrollX: position.scrollX ?? 0,
                    scrollY: position.scrollY ?? 0,
                    focusedElementId: position.focusedElementId ?? null,
                    focusedElementScrollTop:
                        position.focusedElementScrollTop ?? 0,
                    focusedElementSelectionStart:
                        position.focusedElementSelectionStart ?? null,
                    focusedElementSelectionEnd:
                        position.focusedElementSelectionEnd ?? null
                };

                requestAnimationFrame(() => {
                    window.scrollTo(
                        uiPositionRef.current.scrollX,
                        uiPositionRef.current.scrollY
                    );

                    if (uiPositionRef.current.focusedElementId) {
                        const focusedElement = document.getElementById(
                            uiPositionRef.current.focusedElementId
                        );

                        focusedElement?.focus();

                        if (focusedElement instanceof HTMLElement) {
                            focusedElement.scrollTop =
                                uiPositionRef.current.focusedElementScrollTop ?? 0;
                        }

                        if (
                            focusedElement instanceof HTMLTextAreaElement ||
                            focusedElement instanceof HTMLInputElement
                        ) {
                            const selectionStart =
                                uiPositionRef.current.focusedElementSelectionStart;

                            const selectionEnd =
                                uiPositionRef.current.focusedElementSelectionEnd;

                            if (selectionStart !== null && selectionEnd !== null) {
                                focusedElement.setSelectionRange(
                                    selectionStart,
                                    selectionEnd
                                );
                            }
                        }
                    }

                    setIsUiPositionRestored(true);
                });
            } catch (error) {
                console.error('UI position restoration failed:', error);
                setIsUiPositionRestored(true);
            }
        } else {
            setIsUiPositionRestored(true);
        }
    }, [sessionId, deviceId, isRestoring]);

    useEffect(() => {
        if (!isUiPositionRestored || !sessionId || !deviceId) {
            return;
        }

        const storageKey = `syncora-ui-position-${sessionId}-${deviceId}`;

        let saveTimeout: number;

        const saveUiPosition = () => {
            window.clearTimeout(saveTimeout);

            saveTimeout = window.setTimeout(() => {
                const activeElement = document.activeElement;

                const focusedElementId =
                    activeElement instanceof HTMLElement &&
                    activeElement.id
                        ? activeElement.id
                        : null;

                const focusedElementScrollTop =
                    activeElement instanceof HTMLElement
                        ? activeElement.scrollTop
                        : 0;

                const focusedElementSelectionStart =
                    activeElement instanceof HTMLTextAreaElement ||
                    activeElement instanceof HTMLInputElement
                        ? activeElement.selectionStart
                        : null;

                const focusedElementSelectionEnd =
                    activeElement instanceof HTMLTextAreaElement ||
                    activeElement instanceof HTMLInputElement
                        ? activeElement.selectionEnd
                        : null;

                uiPositionRef.current = {
                    scrollX: window.scrollX,
                    scrollY: window.scrollY,
                    focusedElementId,
                    focusedElementScrollTop,
                    focusedElementSelectionStart,
                    focusedElementSelectionEnd
                };

                localStorage.setItem(
                    storageKey,
                    JSON.stringify(uiPositionRef.current)
                );
            }, 300);
        };

        window.addEventListener('scroll', saveUiPosition);
        document.addEventListener('focusin', saveUiPosition);
        document.addEventListener('focusout', saveUiPosition);
        document.addEventListener('selectionchange', saveUiPosition);

        return () => {
            window.removeEventListener('scroll', saveUiPosition);
            document.removeEventListener('focusin', saveUiPosition);
            document.removeEventListener('focusout', saveUiPosition);
            document.removeEventListener('selectionchange', saveUiPosition);
            window.clearTimeout(saveTimeout);
        };
    }, [isUiPositionRestored, sessionId, deviceId]);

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
            brokerURL: WS_URL,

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
                setConnectionStatus('online');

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
                                deviceId: event.deviceId,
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

                // Download events missed while this device was disconnected.
                try {
                    await catchUpWithServer();
                } catch (error) {
                    console.error('Missed-event recovery failed:', error);
                }
            },

            onStompError: (frame) => {
                console.error(
                    'SYNCORA STOMP error:',
                    frame.headers['message']
                );

                setConnectionStatus(
                    navigator.onLine ? 'reconnecting' : 'offline'
                );
            },

            onWebSocketError: (error) => {
                console.error('SYNCORA WebSocket error:', error);

                setConnectionStatus(
                    navigator.onLine ? 'reconnecting' : 'offline'
                );
            },

            onWebSocketClose: () => {
                console.log('SYNCORA offline. Reconnecting...');

                setConnectionStatus(
                    navigator.onLine ? 'reconnecting' : 'offline'
                );
            }
        });

        stompClientRef.current = client;

        // Download what this device missed, merge it, then send local changes.
        const catchUpWithServer = async () => {
            if (!navigator.onLine || !client.connected) return;

            const missingEvents = await fetchMissingWorkspaceEvents(
                token!,
                sessionId!,
                lastSequenceNumberRef.current
            );

            console.log('Missed events downloaded:', missingEvents.length);

            for (const event of missingEvents) {
                processIncomingWorkspaceEvent(event);
            }

            if (hasUnresolvedConflictsRef.current) {
                console.warn(
                    'Pending events are paused until conflicts are resolved.'
                );
                return;
            }

            if (missingEvents.length > 0) {
                // Queued events hold the full old state and would overwrite
                // the remote changes just merged. Replace them with one event
                // containing the merged state (only if it differs from the server).
                await clearPendingWorkspaceEvents(sessionId!, deviceId!);

                const mergedJSON = JSON.stringify(
                    currentWorkspaceStateRef.current
                );

                if (mergedJSON !== lastSavedState.current) {
                    await queueWorkspaceEvent(client, {
                        sessionId: sessionId!,
                        deviceId: deviceId!,
                        eventType: 'WORKSPACE_UPDATED',
                        eventData: mergedJSON
                    });
                    lastSavedState.current = mergedJSON;
                }
                return;
            }

            await replayPendingEvents(client);
        };

        const handleBrowserOnline = () => {
            console.log('Browser connection restored.');
            setConnectionStatus(
                client.connected ? 'online' : 'reconnecting'
            );

            // If the socket survived the offline period, onConnect will not
            // run again, so catch up here. If it did not, onConnect does it.
            if (client.connected) {
                void catchUpWithServer().catch(error => {
                    console.error('Catch-up after reconnect failed:', error);
                });
            } else {
                console.log(
                    'WebSocket is reconnecting. Pending events will replay after connection.'
                );
            }
        };

        const handleBrowserOffline = () => {
            console.log('Browser connection lost.');
            setConnectionStatus('offline');

            // Drop the socket so no server updates arrive while offline.
            client.forceDisconnect();
        };

        window.addEventListener('online', handleBrowserOnline);
        window.addEventListener('offline', handleBrowserOffline);

        client.activate();

        return () => {
            window.removeEventListener('online', handleBrowserOnline);
            window.removeEventListener('offline', handleBrowserOffline);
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
            !lastSavedState.current ||
            isViewOnly ||
            workspaceConflicts.length > 0
        ) {
            return;
        }

        const currentState = {
            activeTab,
            workflowStep,
            unsavedText,
            widgets,
            selectedWidgetId,
            calculations,
            workflowDraft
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
        widgets,
        selectedWidgetId,
        calculations,
        workflowDraft,
        isRestoring,
        token,
        sessionId,
        deviceId,
        isViewOnly,
        workspaceConflicts
    ]);

    // Save the latest workspace state locally for crash recovery.
    useEffect(() => {
        if (
            isRestoring ||
            !token ||
            !sessionId ||
            !deviceId ||
            workspaceConflicts.length > 0
        ) {
            return;
        }

        const currentState = {
            activeTab,
            workflowStep,
            unsavedText,
            widgets,
            selectedWidgetId,
            calculations,
            workflowDraft
        };

        const timeoutId = window.setTimeout(async () => {
            try {
                await saveWorkspaceRecoverySnapshot(
                    sessionId,
                    deviceId,
                    JSON.stringify(currentState),
                    lastSequenceNumberRef.current
                );

                // Remember the last shared state, so offline edits can be
                // compared with it after a reload.
                localStorage.setItem(
                    `syncora-baseline-${sessionId}-${deviceId}`,
                    JSON.stringify(sharedBaselineState.current)
                );

                console.log('Local recovery snapshot saved.');
            } catch (error) {
                console.error(
                    'Local recovery snapshot saving failed:',
                    error
                );
            }
        }, 100);

        return () => {
            window.clearTimeout(timeoutId);
        };
    }, [
        activeTab,
        workflowStep,
        unsavedText,
        widgets,
        selectedWidgetId,
        calculations,
        workflowDraft,
        isRestoring,
        token,
        sessionId,
        deviceId,
        workspaceConflicts
    ]);

    if (!token || !sessionId) {
        navigate('/auth');
        return null;
    }

    function handleLogout() {
        logout();
        navigate('/');
    }

    async function handleStartFresh() {
        if (!token || !sessionId || !deviceId) {
            return;
        }

        if (workspaceConflicts.length > 0) {
            alert('Please resolve synchronization conflicts before starting fresh.');
            return;
        }

        const confirmed = window.confirm(
            'Start fresh? Your current workspace will be reset, but its previous history will be preserved.'
        );

        if (!confirmed) return;

        try {
            setIsStartingFresh(true);

            const freshState: SyncWorkspaceState = {
                activeTab: 'dashboard',
                workflowStep: 1,
                unsavedText: '',
                widgets: [],
                selectedWidgetId: null,
                calculations: [],
                workflowDraft: {
                    formData: {},
                    completedActions: []
                }
            };

            const client = stompClientRef.current;

            if (!client) {
                throw new Error('Synchronization is not initialized.');
            }

            await queueWorkspaceEvent(client, {
                sessionId,
                deviceId,
                eventType: 'WORKSPACE_UPDATED',
                eventData: JSON.stringify(freshState),
                removeOlderWorkspaceEventsOnConfirmation: true
            });

            currentWorkspaceStateRef.current = freshState;
            sharedBaselineState.current = { ...freshState };
            lastSavedState.current = JSON.stringify(freshState);

            setActiveTab(freshState.activeTab);
            setWorkflowStep(freshState.workflowStep);
            setUnsavedText(freshState.unsavedText);
            setWidgets(freshState.widgets ?? []);
            setSelectedWidgetId(freshState.selectedWidgetId ?? null);
            setCalculations(freshState.calculations ?? []);
            setWorkflowDraft(
                freshState.workflowDraft ?? {
                    formData: {},
                    completedActions: []
                }
            );

            console.log('Fresh workspace state queued successfully.');

        } catch (error) {
            console.error('Could not start fresh:', error);
            alert('Could not reset the workspace. Please try again.');
        } finally {
            setIsStartingFresh(false);
        }
    }

    async function handleToggleAccess() {
        if (!token || !deviceId) return;

        const nextLevel: DeviceAccessLevel =
            accessLevel === 'EDITOR' ? 'VIEWER' : 'EDITOR';

        try {
            setAccessLevel(await setDeviceAccess(token, deviceId, nextLevel));
        } catch (error) {
            console.error('Could not change access level:', error);
            alert('Could not change access level. Please try again.');
        }
    }

    async function resolveWorkspaceConflict(
        conflict: WorkspaceConflict,
        choice: 'local' | 'remote'
    ) {
        const nextState: SyncWorkspaceState = {
            ...currentWorkspaceStateRef.current
        };

        if (choice === 'remote') {
            switch (conflict.field) {
                case 'activeTab':
                    if (
                        ['dashboard', 'reports', 'notes'].includes(
                            String(conflict.serverValue)
                        )
                    ) {
                        nextState.activeTab =
                            conflict.serverValue as WorkspaceTab;
                    }
                    break;

                case 'workflowStep':
                    if (typeof conflict.serverValue === 'number') {
                        nextState.workflowStep = conflict.serverValue;
                    }
                    break;

                case 'unsavedText':
                    if (typeof conflict.serverValue === 'string') {
                        nextState.unsavedText = conflict.serverValue;
                    }
                    break;

                case 'widgets':
                    if (Array.isArray(conflict.serverValue)) {
                        nextState.widgets = conflict.serverValue as NonNullable<
                            SyncWorkspaceState['widgets']
                        >;
                    }
                    break;

                case 'selectedWidgetId':
                    if (
                        typeof conflict.serverValue === 'string' ||
                        conflict.serverValue === null
                    ) {
                        nextState.selectedWidgetId =
                            conflict.serverValue;
                    }
                    break;

                case 'calculations':
                    if (Array.isArray(conflict.serverValue)) {
                        nextState.calculations = conflict.serverValue as NonNullable<
                            SyncWorkspaceState['calculations']
                        >;
                    }
                    break;

                case 'workflowDraft':
                    if (
                        typeof conflict.serverValue === 'object' &&
                        conflict.serverValue !== null &&
                        'formData' in conflict.serverValue &&
                        'completedActions' in conflict.serverValue
                    ) {
                        nextState.workflowDraft =
                            conflict.serverValue as NonNullable<
                                SyncWorkspaceState['workflowDraft']
                            >;
                    }
                    break;
            }
        }

        currentWorkspaceStateRef.current = {
            ...nextState
        };

        setActiveTab(nextState.activeTab);
        setWorkflowStep(nextState.workflowStep);
        setUnsavedText(nextState.unsavedText);
        setWidgets(nextState.widgets ?? []);
        setSelectedWidgetId(nextState.selectedWidgetId ?? null);
        setCalculations(nextState.calculations ?? []);
        setWorkflowDraft(
            nextState.workflowDraft ?? {
                formData: {},
                completedActions: []
            }
        );

        const remainingConflicts = workspaceConflicts.filter(
            item => item.field !== conflict.field
        );

        setWorkspaceConflicts(remainingConflicts);
        hasUnresolvedConflictsRef.current =
            remainingConflicts.length > 0;

        // Save the final resolved workspace after all conflicts are resolved.
        if (remainingConflicts.length === 0) {
            try {
                const client = stompClientRef.current;

                if (!client || !token || !sessionId || !deviceId) {
                    throw new Error('Synchronization is not ready.');
                }

                await queueWorkspaceEvent(client, {
                    sessionId,
                    deviceId,
                    eventType: 'WORKSPACE_UPDATED',
                    eventData: JSON.stringify(nextState),
                    removeOlderWorkspaceEventsOnConfirmation: true
                });

                lastSavedState.current = JSON.stringify(nextState);

                console.log('Workspace conflict resolved and saved.');
            } catch (error) {
                console.error('Could not save conflict resolution:', error);
            }
        }
    }

    return (
        <div className="workspace-page" aria-busy={isRestoring}>

            {/* Sidebar */}
            <aside className="workspace-sidebar">

                <div className="workspace-logo">
                    <div className="workspace-logo-icon"><Asterisk size={21} /></div>
                    <span>SYNCORA</span>
                </div>

                <p className="sidebar-label">WORKSPACE</p>

                <button
                    className={`sidebar-link ${
                        activeTab === 'dashboard' ? 'active' : ''
                    }`}
                    onClick={() => setActiveTab('dashboard')}
                    disabled={isViewOnly}
                >
                    <LayoutDashboard size={19} />
                    Dashboard
                </button>

                <button
                    className={`sidebar-link ${
                        activeTab === 'reports' ? 'active' : ''
                    }`}
                    onClick={() => setActiveTab('reports')}
                    disabled={isViewOnly}
                >
                    <ChartColumn size={19} />
                    Reports
                </button>

                <button
                    className={`sidebar-link ${
                        activeTab === 'notes' ? 'active' : ''
                    }`}
                    onClick={() => setActiveTab('notes')}
                    disabled={isViewOnly}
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

                    <span className={`access-badge ${isViewOnly ? 'viewer' : 'editor'}`}>
                        {isViewOnly ? 'View only' : 'Editor'}
                    </span>
                    <button
                        onClick={() => void handleToggleAccess()}
                        disabled={!deviceId}
                        className="sy-btn sy-btn--white sy-btn--sm"
                    >
                        {isViewOnly ? 'Switch to Editor' : 'Switch to View only'}
                    </button>

                    <div className={`workspace-status ${connectionStatus}`}>
                        <span className="workspace-status-dot"></span>

                        {connectionStatus === 'online' ? (
                            <>
                                <Wifi size={16} />
                                Online
                            </>
                        ) : connectionStatus === 'offline' ? (
                            <>
                                <WifiOff size={16} />
                                Offline
                            </>
                        ) : (
                            <>
                                <RefreshCw size={16} />
                                Reconnecting...
                            </>
                        )}
                    </div>
                    <button
                        onClick={() => void handleStartFresh()}
                        disabled={
                            isViewOnly ||
                            isStartingFresh ||
                            isRestoring ||
                            !deviceId ||
                            workspaceConflicts.length > 0
                        }
                        className="sy-btn sy-btn--white sy-btn--sm"
                    >
                        <RotateCcw size={16} />
                        {isStartingFresh ? 'Starting...' : 'Start Fresh'}
                    </button>
                </header>

                <section className="workspace-content" inert={isViewOnly}>

                    {workspaceConflicts.length > 0 && (
                        <section className="workspace-panel">
                            <h2>Synchronization Conflict</h2>

                            <p>
                                The same information was changed on another device.
                                Choose which version you want to keep.
                            </p>

                            {workspaceConflicts.map((conflict, index) => (
                                <div key={`${conflict.field}-${conflict.sequenceNumber}-${index}`}>
                                    <h3>
                                        Conflicting field: {conflict.field}
                                    </h3>

                                    <p>
                                        <strong>Other device's version:</strong>
                                    </p>
                                    <pre>
                                        {String(conflict.serverValue)}
                                    </pre>

                                    <p>
                                        <strong>Your version:</strong>
                                    </p>
                                    <pre>
                                        {String(conflict.localValue)}
                                    </pre>
                                    <div className="conflict-actions">
                                        <button
                                            onClick={() =>
                                                void resolveWorkspaceConflict(conflict, 'local')
                                            }
                                        >
                                            Keep My Version
                                        </button>

                                        <button
                                            onClick={() =>
                                                void resolveWorkspaceConflict(conflict, 'remote')
                                            }
                                        >
                                            Use Other Device's Version
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </section>
                    )}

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

                            <section className="workspace-panel">
                                <h3>Dashboard Builder</h3>

                                <p>
                                    Add components to customize your workspace.
                                </p>

                                <div className="dashboard-builder-actions">
                                    <button
                                        onClick={() => {
                                            const id = crypto.randomUUID();

                                            setWidgets(previous => [
                                                ...previous,
                                                {
                                                    id,
                                                    type: 'kpi',
                                                    title: 'New KPI',
                                                    label: 'New Metric',
                                                    value: 0
                                                }
                                            ]);

                                            setSelectedWidgetId(id);
                                        }}
                                    >
                                        + Add KPI
                                    </button>

                                    <button
                                        onClick={() => {
                                            const id = crypto.randomUUID();

                                            setWidgets(previous => [
                                                ...previous,
                                                {
                                                    id,
                                                    type: 'chart',
                                                    title: 'New Chart',
                                                    chartType: 'bar',
                                                    data: [
                                                        { label: 'January', value: 10 },
                                                        { label: 'February', value: 20 },
                                                        { label: 'March', value: 15 }
                                                    ]
                                                }
                                            ]);

                                            setSelectedWidgetId(id);
                                        }}
                                    >
                                        + Add Chart
                                    </button>

                                    <button
                                        onClick={() => {
                                            const id = crypto.randomUUID();

                                            setWidgets(previous => [
                                                ...previous,
                                                {
                                                    id,
                                                    type: 'table',
                                                    title: 'New Table',
                                                    columns: ['Task', 'Status'],
                                                    rows: [
                                                        {
                                                            Task: 'Example Task',
                                                            Status: 'Pending'
                                                        }
                                                    ]
                                                }
                                            ]);

                                            setSelectedWidgetId(id);
                                        }}
                                    >
                                        + Add Table
                                    </button>

                                    <button
                                        onClick={() => {
                                            const id = crypto.randomUUID();

                                            setWidgets(previous => [
                                                ...previous,
                                                {
                                                    id,
                                                    type: 'text',
                                                    title: 'New Text',
                                                    content: 'Write something here...'
                                                }
                                            ]);

                                            setSelectedWidgetId(id);
                                        }}
                                    >
                                        + Add Text
                                    </button>
                                </div>
                            </section>

                            <section className="workspace-panel">
                                <h3>My Dashboard Components</h3>

                                {widgets.length === 0 ? (
                                    <p>
                                        No components yet. Use the buttons above
                                        to build your dashboard.
                                    </p>
                                ) : (
                                    <div className="dashboard-widgets">
                                        {widgets.map(widget => (
                                            <article
                                                key={widget.id}
                                                className={`dashboard-widget widget-${widget.type} ${
                                                    selectedWidgetId === widget.id
                                                        ? 'selected'
                                                        : ''
                                                }`}
                                                onClick={() =>
                                                    setSelectedWidgetId(widget.id)
                                                }
                                            >
                                                <h4>{widget.title}</h4>

                                                {widget.type === 'kpi' && (
                                                    <>
                                                        <p>{widget.label}</p>
                                                        <strong>{widget.value}</strong>
                                                    </>
                                                )}

                                                {widget.type === 'chart' && (
                                                    <WidgetChart
                                                        chartType={widget.chartType}
                                                        data={widget.data}
                                                    />
                                                )}

                                                {widget.type === 'table' && (
                                                    <table>
                                                        <thead>
                                                            <tr>
                                                                {widget.columns.map(column => (
                                                                    <th key={column}>
                                                                        {column}
                                                                    </th>
                                                                ))}
                                                            </tr>
                                                        </thead>

                                                        <tbody>
                                                            {widget.rows.map((row, index) => (
                                                                <tr key={index}>
                                                                    {widget.columns.map(column => (
                                                                        <td key={column}>
                                                                            {row[column]}
                                                                        </td>
                                                                    ))}
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                )}

                                                {widget.type === 'text' && (
                                                    <p>{widget.content}</p>
                                                )}

                                                <small>
                                                    Click to select this component
                                                </small>
                                            </article>
                                        ))}
                                    </div>
                                )}
                            </section>

                            {widgets
                                .filter(widget => widget.id === selectedWidgetId)
                                .map(widget => (
                                    <section
                                        key={widget.id}
                                        className="workspace-panel"
                                    >
                                        <h3>Edit Component</h3>

                                        <label>Component Title</label>
                                        <input
                                            type="text"
                                            value={widget.title}
                                            onChange={event => {
                                                setWidgets(previous =>
                                                    previous.map(item =>
                                                        item.id === widget.id
                                                            ? {
                                                                ...item,
                                                                title: event.target.value
                                                            }
                                                            : item
                                                    )
                                                );
                                            }}
                                        />

                                        {widget.type === 'kpi' && (
                                            <>
                                                <label>Metric Label</label>
                                                <input
                                                    type="text"
                                                    value={widget.label}
                                                    onChange={event => {
                                                        setWidgets(previous =>
                                                            previous.map(item =>
                                                                item.id === widget.id
                                                                    ? {
                                                                        ...item,
                                                                        label: event.target.value
                                                                    }
                                                                    : item
                                                            )
                                                        );
                                                    }}
                                                />

                                                <label>Metric Value</label>
                                                <input
                                                    type="number"
                                                    value={widget.value}
                                                    onChange={event => {
                                                        const value = Number(event.target.value);

                                                        setWidgets(previous =>
                                                            previous.map(item =>
                                                                item.id === widget.id
                                                                    ? {
                                                                        ...item,
                                                                        value
                                                                    }
                                                                    : item
                                                            )
                                                        );
                                                    }}
                                                />
                                            </>
                                        )}

                                        {widget.type === 'text' && (
                                            <>
                                                <label>Text Content</label>
                                                <textarea
                                                    value={widget.content}
                                                    onChange={event => {
                                                        setWidgets(previous =>
                                                            previous.map(item =>
                                                                item.id === widget.id
                                                                    ? {
                                                                        ...item,
                                                                        content: event.target.value
                                                                    }
                                                                    : item
                                                            )
                                                        );
                                                    }}
                                                />
                                            </>
                                        )}

                                        {widget.type === 'chart' && (
                                            <>
                                                <label>Chart Type</label>

                                                <select
                                                    value={widget.chartType}
                                                    onChange={event => {
                                                        const chartType = event.target.value as
                                                            'bar' | 'line' | 'pie';

                                                        setWidgets(previous =>
                                                            previous.map(item =>
                                                                item.id === widget.id &&
                                                                item.type === 'chart'
                                                                    ? { ...item, chartType }
                                                                    : item
                                                            )
                                                        );
                                                    }}
                                                >
                                                    <option value="bar">Bar</option>
                                                    <option value="line">Line</option>
                                                    <option value="pie">Pie</option>
                                                </select>

                                                <h4>Edit Chart Data</h4>

                                                {widget.data.map((point, index) => (
                                                    <div key={index}>
                                                        <label>Label {index + 1}</label>

                                                        <input
                                                            type="text"
                                                            value={point.label}
                                                            onChange={event => {
                                                                const label = event.target.value;

                                                                setWidgets(previous =>
                                                                    previous.map(item => {
                                                                        if (
                                                                            item.id !== widget.id ||
                                                                            item.type !== 'chart'
                                                                        ) {
                                                                            return item;
                                                                        }

                                                                        const data = [...item.data];
                                                                        data[index] = {
                                                                            ...data[index],
                                                                            label
                                                                        };

                                                                        return { ...item, data };
                                                                    })
                                                                );
                                                            }}
                                                        />

                                                        <label>Value {index + 1}</label>

                                                        <input
                                                            type="number"
                                                            value={point.value}
                                                            onChange={event => {
                                                                const value = Number(event.target.value);

                                                                setWidgets(previous =>
                                                                    previous.map(item => {
                                                                        if (
                                                                            item.id !== widget.id ||
                                                                            item.type !== 'chart'
                                                                        ) {
                                                                            return item;
                                                                        }

                                                                        const data = [...item.data];
                                                                        data[index] = {
                                                                            ...data[index],
                                                                            value
                                                                        };

                                                                        return { ...item, data };
                                                                    })
                                                                );
                                                            }}
                                                        />

                                                        <button className="btn-danger"
                                                            type="button"
                                                            onClick={() => {
                                                                setWidgets(previous =>
                                                                    previous.map(item =>
                                                                        item.id === widget.id &&
                                                                        item.type === 'chart'
                                                                            ? {
                                                                                ...item,
                                                                                data: item.data.filter(
                                                                                    (_, i) => i !== index
                                                                                )
                                                                            }
                                                                            : item
                                                                    )
                                                                );
                                                            }}
                                                        >
                                                            Delete Data Point
                                                        </button>
                                                    </div>
                                                ))}

                                                <button className="btn-add"
                                                    type="button"
                                                    onClick={() => {
                                                        setWidgets(previous =>
                                                            previous.map(item =>
                                                                item.id === widget.id &&
                                                                item.type === 'chart'
                                                                    ? {
                                                                        ...item,
                                                                        data: [
                                                                            ...item.data,
                                                                            {
                                                                                label: `Item ${item.data.length + 1}`,
                                                                                value: 0
                                                                            }
                                                                        ]
                                                                    }
                                                                    : item
                                                            )
                                                        );
                                                    }}
                                                >
                                                    + Add Data Point
                                                </button>
                                            </>
                                        )}

                                        {widget.type === 'table' && (
                                            <>
                                                <h4>Edit Table Data</h4>

                                                {widget.rows.map((row, rowIndex) => (
                                                    <div key={rowIndex}>
                                                        <strong>Row {rowIndex + 1}</strong>

                                                        {widget.columns.map(column => (
                                                            <div key={column}>
                                                                <label>{column}</label>

                                                                <input
                                                                    type="text"
                                                                    value={row[column] ?? ''}
                                                                    onChange={event => {
                                                                        const value = event.target.value;

                                                                        setWidgets(previous =>
                                                                            previous.map(item => {
                                                                                if (
                                                                                    item.id !== widget.id ||
                                                                                    item.type !== 'table'
                                                                                ) {
                                                                                    return item;
                                                                                }

                                                                                const rows = [...item.rows];

                                                                                rows[rowIndex] = {
                                                                                    ...rows[rowIndex],
                                                                                    [column]: value
                                                                                };

                                                                                return {
                                                                                    ...item,
                                                                                    rows
                                                                                };
                                                                            })
                                                                        );
                                                                    }}
                                                                />
                                                            </div>
                                                        ))}

                                                        <button className="btn-danger"
                                                            type="button"
                                                            onClick={() => {
                                                                setWidgets(previous =>
                                                                    previous.map(item =>
                                                                        item.id === widget.id &&
                                                                        item.type === 'table'
                                                                            ? {
                                                                                ...item,
                                                                                rows: item.rows.filter(
                                                                                    (_, index) =>
                                                                                        index !== rowIndex
                                                                                )
                                                                            }
                                                                            : item
                                                                    )
                                                                );
                                                            }}
                                                        >
                                                            Delete Row
                                                        </button>
                                                    </div>
                                                ))}

                                                <button className="btn-add"
                                                    type="button"
                                                    onClick={() => {
                                                        setWidgets(previous =>
                                                            previous.map(item => {
                                                                if (
                                                                    item.id !== widget.id ||
                                                                    item.type !== 'table'
                                                                ) {
                                                                    return item;
                                                                }

                                                                const newRow: Record<string, string> = {};

                                                                item.columns.forEach(column => {
                                                                    newRow[column] = '';
                                                                });

                                                                return {
                                                                    ...item,
                                                                    rows: [...item.rows, newRow]
                                                                };
                                                            })
                                                        );
                                                    }}
                                                >
                                                    + Add Row
                                                </button>
                                            </>
                                        )}

                                        <button className="btn-danger"
                                            type="button"
                                            onClick={() => {
                                                setWidgets(previous =>
                                                    previous.filter(
                                                        item => item.id !== widget.id
                                                    )
                                                );

                                                setSelectedWidgetId(null);
                                            }}
                                        >
                                            Delete Component
                                        </button>
                                    </section>
                                ))}

                            <section className="workspace-panel">
                                <h3>Temporary Calculations</h3>

                                <p>
                                    Save calculations and resume them across devices.
                                </p>

                                <button className="btn-add"
                                    type="button"
                                    onClick={() => {
                                        const id = crypto.randomUUID();

                                        setCalculations(previous => [
                                            ...previous,
                                            {
                                                id,
                                                label: 'New Calculation',
                                                expression: '',
                                                result: null,
                                                status: 'draft'
                                            }
                                        ]);
                                    }}
                                >
                                    + New Calculation
                                </button>

                                {calculations.map(calculation => (
                                    <div key={calculation.id}>
                                        <label>Calculation Name</label>

                                        <input
                                            type="text"
                                            value={calculation.label}
                                            onChange={event => {
                                                const label = event.target.value;

                                                setCalculations(previous =>
                                                    previous.map(item =>
                                                        item.id === calculation.id
                                                            ? { ...item, label }
                                                            : item
                                                    )
                                                );
                                            }}
                                        />

                                        <label>Expression</label>

                                        <input
                                            type="text"
                                            placeholder="Example: 100 + 200 * 2"
                                            value={calculation.expression}
                                            onChange={event => {
                                                const expression = event.target.value;

                                                setCalculations(previous =>
                                                    previous.map(item =>
                                                        item.id === calculation.id
                                                            ? {
                                                                ...item,
                                                                expression,
                                                                result: null,
                                                                status: 'draft'
                                                            }
                                                            : item
                                                    )
                                                );
                                            }}
                                        />

                                        <p>
                                            Status: {calculation.status}
                                        </p>

                                        <button className="btn-primary"
                                            type="button"
                                            onClick={() => {
                                                try {
                                                    const result = evaluateCalculation(calculation.expression);

                                                    setCalculations(previous =>
                                                        previous.map(item =>
                                                            item.id === calculation.id
                                                                ? { ...item, result, status: 'calculated' }
                                                                : item
                                                        )
                                                    );

                                                    setCalculationErrors(previous => {
                                                        const updated = { ...previous };
                                                        delete updated[calculation.id];
                                                        return updated;
                                                    });
                                                } catch (error) {
                                                    setCalculationErrors(previous => ({
                                                        ...previous,
                                                        [calculation.id]: error instanceof Error
                                                            ? error.message
                                                            : 'Invalid calculation.'
                                                    }));
                                                }
                                            }}
                                        >
                                            Calculate
                                        </button>

                                        {calculationErrors[calculation.id] && (
                                            <p className="calc-error">
                                                {calculationErrors[calculation.id]}
                                            </p>
                                        )}

                                        {calculation.result !== null && (
                                            <p>
                                                Result: {calculation.result}
                                            </p>
                                        )}

                                        <button className="btn-danger"
                                            type="button"
                                            onClick={() => {
                                                setCalculations(previous =>
                                                    previous.filter(
                                                        item => item.id !== calculation.id
                                                    )
                                                );
                                            }}
                                        >
                                            Delete Calculation
                                        </button>
                                    </div>
                                ))}
                            </section>

                            <section className="workspace-panel">
                                <h3>Unfinished Workflow</h3>
                                <p>Your progress is saved as you work.</p>

                                <label>Task Name</label>
                                <input
                                    type="text"
                                    placeholder="Enter task name"
                                    value={workflowDraft.formData.taskName ?? ''}
                                    onChange={event => {
                                        setWorkflowDraft(previous => ({
                                            ...previous,
                                            formData: {
                                                ...previous.formData,
                                                taskName: event.target.value
                                            }
                                        }));
                                    }}
                                />

                                <label>Assigned To</label>
                                <input
                                    type="text"
                                    placeholder="Enter assigned person"
                                    value={workflowDraft.formData.assignedTo ?? ''}
                                    onChange={event => {
                                        setWorkflowDraft(previous => ({
                                            ...previous,
                                            formData: {
                                                ...previous.formData,
                                                assignedTo: event.target.value
                                            }
                                        }));
                                    }}
                                />

                                <label>Task Description</label>
                                <textarea
                                    placeholder="Describe the task..."
                                    value={workflowDraft.formData.description ?? ''}
                                    onChange={event => {
                                        setWorkflowDraft(previous => ({
                                            ...previous,
                                            formData: {
                                                ...previous.formData,
                                                description: event.target.value
                                            }
                                        }));
                                    }}
                                />

                                <div className="workflow-checklist">
                                    <h4>Task Progress</h4>

                                    {[
                                        'Collect requirements',
                                        'Prepare the work',
                                        'Review the result',
                                        'Complete the task'
                                    ].map(action => (
                                        <label key={action}>
                                            <input
                                                type="checkbox"
                                                checked={workflowDraft.completedActions.includes(action)}
                                                onChange={event => {
                                                    setWorkflowDraft(previous => ({
                                                        ...previous,
                                                        completedActions: event.target.checked
                                                            ? [...previous.completedActions, action]
                                                            : previous.completedActions.filter(
                                                                item => item !== action
                                                            )
                                                    }));
                                                }}
                                            />
                                            {action}
                                        </label>
                                    ))}

                                    <p>
                                        Completed: {workflowDraft.completedActions.length} / 4
                                    </p>
                                </div>
                            </section>
                        </>
                    )}

                    {activeTab === 'reports' && (
                        <ReportsPanel
                            workflowStep={workflowStep}
                            widgets={widgets}
                            calculations={calculations}
                            workflowDraft={workflowDraft}
                            unsavedText={unsavedText}
                            connectionStatus={connectionStatus}
                            conflictCount={workspaceConflicts.length}
                        />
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
                                id="workspace-notes"
                                className="workspace-notes"
                                value={unsavedText}
                                onChange={(event) => {
                                    const newText = event.target.value;

                                    currentWorkspaceStateRef.current = {
                                        ...currentWorkspaceStateRef.current,
                                        unsavedText: newText
                                    };

                                    console.log('LOCAL NOTES EDIT:', {
                                        refText: currentWorkspaceStateRef.current.unsavedText,
                                        stateText: newText
                                    });

                                    setUnsavedText(newText);
                                }}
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
