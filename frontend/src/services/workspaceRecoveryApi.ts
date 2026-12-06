
import { reconstructWorkspace } from './workspaceRecoveryService';
import { initialWorkspaceState } from '../types/workspace';
import type { WorkspaceState } from '../types/workspace';
import { API_URL } from '../config';

const API_BASE_URL = `${API_URL}/api/snapshots`;

interface RecoverySnapshot {
    snapshotData: string;
    sequenceNumber: number;
}

interface RecoveryEvent {
    eventId: string;
    deviceId: string;
    eventType: string;
    eventData: string;
    sequenceNumber: number;
}

interface RecoveryResponse {
    snapshot: RecoverySnapshot;
    events: RecoveryEvent[];
}

export interface WorkspaceRecoveryResult {
    workspace: WorkspaceState;
    lastSequenceNumber: number;
    lastDeviceId: string | null;
}

// Download and reconstruct a workspace, including its latest event sequence.
export async function restoreWorkspaceSessionWithSequence(
    token: string,
    sessionId: string
): Promise<WorkspaceRecoveryResult> {

    const response = await fetch(
        `${API_BASE_URL}/session/${sessionId}/restore`,
        {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        }
    );

    const data = await response.json();

    if (
        !response.ok &&
        response.status === 404 &&
        data.message === 'No snapshots found for this session.'
    ) {
        console.log('No initial snapshot found. Creating one...');

        await createInitialWorkspaceSnapshot(
            token,
            sessionId,
            'My Workspace'
        );

        return restoreWorkspaceSessionWithSequence(token, sessionId);
    }

    if (!response.ok) {
        throw new Error(
            data.message || 'Could not restore workspace.'
        );
    }

    const recoveryData = data as RecoveryResponse;

    const workspace = reconstructWorkspace(recoveryData);

    const eventSequences = recoveryData.events.map(
        event => event.sequenceNumber
    );

    const lastSequenceNumber = Math.max(
        recoveryData.snapshot.sequenceNumber || 0,
        ...eventSequences
    );

    const orderedEvents = [...recoveryData.events].sort(
        (a, b) => a.sequenceNumber - b.sequenceNumber
    );

    const lastDeviceId =
        orderedEvents.length > 0
            ? orderedEvents[orderedEvents.length - 1].deviceId
            : null;

    return {
        workspace,
        lastSequenceNumber,
        lastDeviceId
    };
}

// Keep the existing simple restoration function available.
export async function restoreWorkspaceSession(
    token: string,
    sessionId: string
): Promise<WorkspaceState> {

    const result = await restoreWorkspaceSessionWithSequence(
        token,
        sessionId
    );

    return result.workspace;
}

// Create the initial snapshot for a new workspace.
export async function createInitialWorkspaceSnapshot(
    token: string,
    sessionId: string,
    workspaceName: string
): Promise<void> {

    const initialState: WorkspaceState = {
        ...initialWorkspaceState,
        workspace: workspaceName
    };

    const response = await fetch(API_BASE_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
            sessionId,
            snapshotData: JSON.stringify(initialState)
        })
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.message || 'Could not create initial workspace snapshot.'
        );
    }
}

export async function fetchMissingWorkspaceEvents(
    token: string,
    sessionId: string,
    afterSequence: number
): Promise<RecoveryEvent[]> {

    const response = await fetch(
        `${API_URL}/api/events/session/${sessionId}/missing?afterSequence=${afterSequence}`,
        {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        }
    );

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.message || 'Could not download missed workspace events.'
        );
    }

    return data as RecoveryEvent[];
}
