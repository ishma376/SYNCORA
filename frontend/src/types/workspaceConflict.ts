
// Fields that can produce synchronization conflicts.
export type WorkspaceConflictField =
    | 'activeTab'
    | 'workflowStep'
    | 'unsavedText'
    | 'widgets'
    | 'selectedWidgetId'
    | 'calculations'
    | 'workflowDraft';

// Represents one field where two devices made different changes.
export interface WorkspaceConflict {
    field: WorkspaceConflictField;

    // Value currently saved on the server.
    serverValue: unknown;

    // Value edited locally on this device.
    localValue: unknown;

    // Device that submitted the conflicting server event.
    remoteDeviceId: string;

    // Sequence number of the conflicting event.
    sequenceNumber: number;
}
