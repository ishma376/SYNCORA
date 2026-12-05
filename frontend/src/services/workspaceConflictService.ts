
import type { WorkspaceState } from '../types/workspace';
import type {
    WorkspaceConflict,
    WorkspaceConflictField
} from '../types/workspaceConflict';

// All shared fields synchronized between devices.
export type SyncWorkspaceState = Pick<
    WorkspaceState,
    'activeTab' | 'workflowStep' | 'unsavedText'
> & Partial<
    Pick<
        WorkspaceState,
        | 'widgets'
        | 'selectedWidgetId'
        | 'calculations'
        | 'workflowDraft'
    >
>;

interface ConflictDetectionResult {
    mergedState: SyncWorkspaceState;
    conflicts: WorkspaceConflict[];
}

// Compare primitive values, arrays and nested objects.
function areValuesEqual(
    first: unknown,
    second: unknown
): boolean {
    return JSON.stringify(first) === JSON.stringify(second);
}

// Compare local and remote changes against the last shared state.
export function detectWorkspaceConflicts(
    baseline: SyncWorkspaceState,
    localState: SyncWorkspaceState,
    remoteState: SyncWorkspaceState,
    remoteDeviceId: string,
    sequenceNumber: number
): ConflictDetectionResult {

    const mergedState: SyncWorkspaceState = { ...baseline };
    const conflicts: WorkspaceConflict[] = [];

    const fields: WorkspaceConflictField[] = [
        'activeTab',
        'workflowStep',
        'unsavedText',
        'widgets',
        'selectedWidgetId',
        'calculations',
        'workflowDraft'
    ];

    for (const field of fields) {

        const localValue = localState[field];
        const remoteValue = remoteState[field];
        const baselineValue = baseline[field];

        const localChanged = !areValuesEqual(
            localValue,
            baselineValue
        );

        const remoteChanged = !areValuesEqual(
            remoteValue,
            baselineValue
        );

        // Both devices changed the same field differently.
        if (
            localChanged &&
            remoteChanged &&
            !areValuesEqual(localValue, remoteValue)
        ) {
            Object.assign(mergedState, {
                [field]: localValue
            });

            conflicts.push({
                field,
                serverValue: remoteValue,
                localValue,
                remoteDeviceId,
                sequenceNumber
            });

            continue;
        }

        // Accept the remote change if there is no local conflict.
        if (remoteChanged) {
            Object.assign(mergedState, {
                [field]: remoteValue
            });
        } else {
            // Preserve the local value if only this device changed it.
            Object.assign(mergedState, {
                [field]: localValue
            });
        }
    }

    return {
        mergedState,
        conflicts
    };
}
