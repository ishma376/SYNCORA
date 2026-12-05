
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

function normalizeWorkspaceState(
    state: Partial<WorkspaceState>
): WorkspaceState {
    const draft = state.workflowDraft;

    return {
        workspace:
            typeof state.workspace === 'string'
                ? state.workspace
                : initialWorkspaceState.workspace,

        activeTab:
            ['dashboard', 'reports', 'notes'].includes(
                String(state.activeTab)
            )
                ? state.activeTab as WorkspaceState['activeTab']
                : initialWorkspaceState.activeTab,

        workflowStep:
            typeof state.workflowStep === 'number' &&
            Number.isFinite(state.workflowStep)
                ? state.workflowStep
                : initialWorkspaceState.workflowStep,

        unsavedText:
            typeof state.unsavedText === 'string'
                ? state.unsavedText
                : initialWorkspaceState.unsavedText,

        widgets: Array.isArray(state.widgets)
            ? state.widgets
            : [],

        selectedWidgetId:
            typeof state.selectedWidgetId === 'string' ||
            state.selectedWidgetId === null
                ? state.selectedWidgetId
                : null,

        calculations: Array.isArray(state.calculations)
            ? state.calculations
            : [],

        workflowDraft: {
            formData:
                draft &&
                typeof draft.formData === 'object' &&
                draft.formData !== null &&
                !Array.isArray(draft.formData)
                    ? draft.formData
                    : {},

            completedActions:
                draft &&
                Array.isArray(draft.completedActions)
                    ? draft.completedActions.filter(
                        (action): action is string =>
                            typeof action === 'string'
                    )
                    : []
        }
    };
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

        return normalizeWorkspaceState(workspace);

    } catch (error) {
        console.error('Workspace reconstruction failed:', error);
        throw new Error('Could not restore the saved workspace.');
    }
}
