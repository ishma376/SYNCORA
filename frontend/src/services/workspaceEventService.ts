
import { API_URL } from '../config';

const API_BASE_URL = `${API_URL}/api/events`;

interface CreateWorkspaceEventInput {
    token: string;
    sessionId: string;
    deviceId: string;
    eventData: string;
}

interface WorkspaceEventResponse {
    eventId: string;
    sessionId: string;
    deviceId: string;
    eventType: string;
    eventData: string;
    sequenceNumber: number;
    createdAt: string;
}

export async function saveWorkspaceEvent(
    input: CreateWorkspaceEventInput
): Promise<WorkspaceEventResponse> {

    const response = await fetch(API_BASE_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${input.token}`
        },
        body: JSON.stringify({
            sessionId: input.sessionId,
            deviceId: input.deviceId,
            eventType: 'WORKSPACE_UPDATED',
            eventData: input.eventData
        })
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.message || 'Could not save workspace event.'
        );
    }

    return data as WorkspaceEventResponse;
}
