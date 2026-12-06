
import { reconstructWorkspace } from './workspaceRecoveryService';

const testRecoveryData = {
    snapshot: {
        snapshotData: JSON.stringify({
            workspace: 'SYNCORA test',
            activeTab: 'dashboard',
            workflowStep: 2,
            unsavedText: 'Snapshot test'
        }),
        sequenceNumber: 22
    },
    events: [
        {
            eventId: 'test-event-23',
            eventType: 'WORKSPACE_UPDATED',
            eventData: JSON.stringify({
                activeTab: 'reports',
                workflowStep: 3,
                unsavedText: 'Testing recovery after snapshot'
            }),
            sequenceNumber: 23
        }
    ]
};

const restoredWorkspace = reconstructWorkspace(testRecoveryData);

console.log('RESTORED WORKSPACE:');
console.log(JSON.stringify(restoredWorkspace, null, 2));
