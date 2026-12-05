
import {
    offlineDB,
    type WorkspaceRecoverySnapshot
} from '../db/offlineDB';

export async function saveWorkspaceRecoverySnapshot(
    sessionId: string,
    deviceId: string,
    workspaceData: string,
    baseSequenceNumber: number
): Promise<void> {
    const existingSnapshot = await offlineDB
        .workspaceRecoverySnapshots
        .where('[sessionId+deviceId]')
        .equals([sessionId, deviceId])
        .first();

    const snapshot: WorkspaceRecoverySnapshot = {
        sessionId,
        deviceId,
        workspaceData,
        baseSequenceNumber,
        updatedAt: new Date().toISOString()
    };

    if (existingSnapshot?.id !== undefined) {
        await offlineDB.workspaceRecoverySnapshots.put({
            ...snapshot,
            id: existingSnapshot.id
        });
    } else {
        await offlineDB.workspaceRecoverySnapshots.add(snapshot);
    }
}

export async function getWorkspaceRecoverySnapshot(
    sessionId: string,
    deviceId: string
): Promise<WorkspaceRecoverySnapshot | undefined> {
    return offlineDB
        .workspaceRecoverySnapshots
        .where('[sessionId+deviceId]')
        .equals([sessionId, deviceId])
        .first();
}

export async function removeWorkspaceRecoverySnapshot(
    sessionId: string,
    deviceId: string
): Promise<void> {
    await offlineDB
        .workspaceRecoverySnapshots
        .where('[sessionId+deviceId]')
        .equals([sessionId, deviceId])
        .delete();
}
