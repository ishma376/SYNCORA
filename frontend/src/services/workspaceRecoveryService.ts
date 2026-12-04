
import {
    initialWorkspaceState,
    type WorkspaceState
} from '../types/workspace';

// Represents the snapshot returned by the backend.
interface RecoverySnapshot {
    snapshotData: string;
    sequenceNumber: number;
}

// Represents an event returned by the backend.
interface RecoveryEvent {
    eventId: string;
    eventType: string;
    eventData: string;
    sequenceNumber: number;
}

// Represents the complete backend recovery response.
interface RecoveryResponse {
    snapshot: RecoverySnapshot;
    events: RecoveryEvent[];
}

// Rebuilds the workspace using its snapshot and later events.
export function reconstructWorkspace(
    recoveryData: RecoveryResponse
): WorkspaceState {

    // Start with the initial state.
    let workspace: WorkspaceState = { ...initialWorkspaceState };

    try {
        // Restore the saved snapshot.
        workspace = {
            ...workspace,
            ...JSON.parse(recoveryData.snapshot.snapshotData)
        };

        // Apply events in sequence order.
        const orderedEvents = [...recoveryData.events].sort(
            (a, b) => a.sequenceNumber - b.sequenceNumber
        );

        for (const event of orderedEvents) {
            if (event.eventType === 'WORKSPACE_UPDATED') {
                const eventChanges = JSON.parse(event.eventData);

                workspace = {
                    ...workspace,
                    ...eventChanges
                };
            }
        }

        return workspace;

    } catch (error) {
        console.error('Workspace reconstruction failed:', error);
        throw new Error('Could not restore the saved workspace.');
    }
}
