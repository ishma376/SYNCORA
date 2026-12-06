
import { API_URL } from '../config';

const API_BASE_URL = `${API_URL}/api/sessions`;

export interface WorkspaceSession {
    sessionId: string;
    sessionName: string;
    status: string;
    createdAt: string;
    updatedAt?: string;
}

interface CreateSessionResponse {
    message: string;
    sessionId: string;
    sessionName: string;
    status: string;
    createdAt: string;
}

// Create a new workspace session.
export async function createWorkspaceSession(
    token: string,
    sessionName: string
): Promise<CreateSessionResponse> {

    const response = await fetch(API_BASE_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ sessionName })
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || 'Could not create workspace session.');
    }

    return data;
}

// Retrieve all workspace sessions belonging to the logged-in user.
export async function getWorkspaceSessions(
    token: string
): Promise<WorkspaceSession[]> {

    const response = await fetch(API_BASE_URL, {
        method: 'GET',
        headers: {
            'Authorization': `Bearer ${token}`
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || 'Could not retrieve workspace sessions.');
    }

    return data;
}
