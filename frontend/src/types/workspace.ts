
// Defines the information SYNCORA must remember about a workspace.
export interface WorkspaceState {
    workspace: string;
    activeTab: string;
    workflowStep: number;
    unsavedText: string;
}

// Initial workspace state when no previous workspace is available.
export const initialWorkspaceState: WorkspaceState = {
    workspace: 'My Workspace',
    activeTab: 'dashboard',
    workflowStep: 1,
    unsavedText: ''
};
