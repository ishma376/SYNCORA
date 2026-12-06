
import { Client } from '@stomp/stompjs';

import {
    savePendingEvent,
    getPendingEvents,
    getPendingEventByClientEventId,
    removePendingEventByClientEventId,
    removePendingWorkspaceEvents
} from './offlineService';

// Represents the information needed to send a workspace event.
interface WorkspaceEventInput {
    sessionId: string;
    deviceId: string;
    eventType: string;
    eventData: string;
    removeOlderWorkspaceEventsOnConfirmation?: boolean;
}

// Subscribe to server confirmations.
// Remove an event from IndexedDB only after server confirmation.
export function subscribeToSyncConfirmations(
    client: Client
): void {

    client.subscribe(
        '/user/queue/sync-status',
        async (message) => {

            try {
                const confirmedEvent = JSON.parse(message.body);

                const clientEventId = confirmedEvent.eventId;

                if (clientEventId) {
                    const pendingEvent =
                        await getPendingEventByClientEventId(clientEventId);

                    // Clean up older workspace updates only when requested.
                    if (
                        pendingEvent?.removeOlderWorkspaceEventsOnConfirmation
                    ) {
                        await removePendingWorkspaceEvents(
                            pendingEvent.sessionId,
                            pendingEvent.deviceId,
                            clientEventId
                        );
                    }

                    // Remove the confirmed event itself.
                    await removePendingEventByClientEventId(clientEventId);

                    console.log(
                        'Event synchronized:',
                        clientEventId
                    );
                }

            } catch (error) {
                console.error(
                    'Could not process server confirmation:',
                    error
                );
            }
        }
    );
}

// Send an event through WebSocket.
function sendEvent(
    client: Client,
    event: {
        clientEventId: string;
        sessionId: string;
        deviceId: string;
        eventType: string;
        eventData: string;
    }
): void {

    if (!client.connected || !navigator.onLine) {
        console.log('Browser offline or WebSocket disconnected. Event remains queued.');
        return;
    }

    client.publish({
        destination: '/app/sync/' + event.sessionId,
        body: JSON.stringify(event)
    });
}

// Save an event locally and send it if connected.
export async function queueWorkspaceEvent(
    client: Client,
    input: WorkspaceEventInput
): Promise<string> {

    const event = {
        clientEventId: crypto.randomUUID(),
        sessionId: input.sessionId,
        deviceId: input.deviceId,
        eventType: input.eventType,
        eventData: input.eventData,
        createdAt: new Date().toISOString(),
        removeOlderWorkspaceEventsOnConfirmation:
            input.removeOlderWorkspaceEventsOnConfirmation ?? false
    };

    // Save first so the event is not lost if sending fails.
    await savePendingEvent(event);

    // Send immediately if the WebSocket is connected.
    if (client.connected) {
        sendEvent(client, {
            clientEventId: event.clientEventId,
            sessionId: event.sessionId,
            deviceId: event.deviceId,
            eventType: event.eventType,
            eventData: event.eventData
        });
    }

    return event.clientEventId;
}

// Replay locally saved events after reconnecting.
export async function replayPendingEvents(
    client: Client
): Promise<void> {

    if (!client.connected) {
        return;
    }

    const pendingEvents = await getPendingEvents();

    console.log(
        'Pending events waiting for synchronization:',
        pendingEvents.length
    );

    for (const event of pendingEvents) {

        sendEvent(client, {
            clientEventId: event.clientEventId,
            sessionId: event.sessionId,
            deviceId: event.deviceId,
            eventType: event.eventType,
            eventData: event.eventData
        });
    }
}
