
import Dexie, { type Table } from 'dexie';

// Represents one workspace event waiting to be synchronized.
export interface PendingEvent {
    id?: number;
    clientEventId: string;
    sessionId: string;
    deviceId: string;
    eventType: string;
    eventData: string;
    createdAt: string;
    removeOlderWorkspaceEventsOnConfirmation?: boolean;
}

// Represents the latest locally saved workspace state.
export interface WorkspaceRecoverySnapshot {
    id?: number;
    sessionId: string;
    deviceId: string;
    workspaceData: string;
    baseSequenceNumber: number;
    updatedAt: string;
}

// Stores unresolved workspace conflicts for local recovery.
export interface WorkspaceConflictSnapshot {
    id?: number;
    sessionId: string;
    deviceId: string;
    conflictsData: string;
    updatedAt: string;
}

// Local IndexedDB database for SYNCORA.
class SyncoraOfflineDB extends Dexie {
    pendingEvents!: Table<PendingEvent, number>;

    workspaceRecoverySnapshots!: Table<
        WorkspaceRecoverySnapshot,
        number
    >;

    workspaceConflictSnapshots!: Table<
        WorkspaceConflictSnapshot,
        number
    >;

    constructor() {
        super('SYNCORA_Offline_DB');

        this.version(1).stores({
            pendingEvents: '++id, sessionId, createdAt'
        });

        this.version(2).stores({
            pendingEvents: '++id, sessionId, createdAt',
            workspaceRecoverySnapshots:
                '++id, sessionId, deviceId, [sessionId+deviceId]'
        });

        this.version(3).stores({
            pendingEvents: '++id, sessionId, createdAt',
            workspaceRecoverySnapshots:
                '++id, sessionId, deviceId, [sessionId+deviceId]',
            workspaceConflictSnapshots:
                '++id, sessionId, deviceId, [sessionId+deviceId]'
        });
    }
}

// Create one shared database instance.
export const offlineDB = new SyncoraOfflineDB();
