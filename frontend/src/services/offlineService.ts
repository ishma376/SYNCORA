import { offlineDB, type PendingEvent } from '../db/offlineDB';

// Save an event locally when it cannot be sent to the server.
export async function savePendingEvent(
    event: Omit<PendingEvent, 'id'>
): Promise<void> {
    await offlineDB.pendingEvents.add(event);
}

// Get all events waiting to be synchronized.
export async function getPendingEvents(): Promise<PendingEvent[]> {
    return offlineDB.pendingEvents
        .orderBy('id')
        .toArray();
}

// Delete an event after the server successfully saves it.
export async function removePendingEvent(
    id: number
): Promise<void> {
    await offlineDB.pendingEvents.delete(id);
}

// Count how many events are waiting.
export async function getPendingEventCount(): Promise<number> {
    return offlineDB.pendingEvents.count();
}

// Remove a pending event after the server confirms its client-generated ID.
export async function removePendingEventByClientEventId(
    clientEventId: string
): Promise<void> {
    const events = await offlineDB.pendingEvents.toArray();

    const matchingEvent = events.find(
        event => event.clientEventId === clientEventId
    );

    if (matchingEvent?.id !== undefined) {
        await offlineDB.pendingEvents.delete(matchingEvent.id);
    }
}

// Remove outdated full-workspace updates after a conflict is resolved.
export async function removePendingWorkspaceEvents(
    sessionId: string,
    deviceId: string,
    keepClientEventId: string
): Promise<void> {
    await offlineDB.pendingEvents
        .where('sessionId')
        .equals(sessionId)
        .filter(
            event =>
                event.deviceId === deviceId &&
                event.eventType === 'WORKSPACE_UPDATED' &&
                event.clientEventId !== keepClientEventId
        )
        .delete();
}