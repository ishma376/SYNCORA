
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
}

// Local IndexedDB database for SYNCORA.
class SyncoraOfflineDB extends Dexie {
    pendingEvents!: Table<PendingEvent, number>;

    constructor() {
        super('SYNCORA_Offline_DB');

        this.version(1).stores({
            pendingEvents: '++id, sessionId, createdAt'
        });
    }
}

// Create one shared database instance.
export const offlineDB = new SyncoraOfflineDB();
