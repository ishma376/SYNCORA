
import { offlineDB } from '../db/offlineDB';

// Save unresolved conflicts for this session and device.
export async function saveWorkspaceConflicts(
    sessionId: string,
    deviceId: string,
    conflicts: unknown[]
): Promise<void> {
    const existing = await offlineDB.workspaceConflictSnapshots
        .where('[sessionId+deviceId]')
        .equals([sessionId, deviceId])
        .first();

    if (conflicts.length === 0) {
        if (existing?.id !== undefined) {
            await offlineDB.workspaceConflictSnapshots.delete(
                existing.id
            );
        }
        return;
    }

    const snapshot = {
        ...(existing?.id !== undefined ? { id: existing.id } : {}),
        sessionId,
        deviceId,
        conflictsData: JSON.stringify(conflicts),
        updatedAt: new Date().toISOString()
    };

    await offlineDB.workspaceConflictSnapshots.put(snapshot);
}

// Restore unresolved conflicts after refresh or browser reopening.
export async function getWorkspaceConflicts(
    sessionId: string,
    deviceId: string
): Promise<unknown[]> {
    const snapshot = await offlineDB.workspaceConflictSnapshots
        .where('[sessionId+deviceId]')
        .equals([sessionId, deviceId])
        .first();

    if (!snapshot) {
        return [];
    }

    try {
        const conflicts = JSON.parse(snapshot.conflictsData);

        return Array.isArray(conflicts) ? conflicts : [];
    } catch (error) {
        console.error('Could not restore workspace conflicts:', error);
        return [];
    }
}

// Remove saved conflicts after they have been resolved.
export async function clearWorkspaceConflicts(
    sessionId: string,
    deviceId: string
): Promise<void> {
    await offlineDB.workspaceConflictSnapshots
        .where('[sessionId+deviceId]')
        .equals([sessionId, deviceId])
        .delete();
}
