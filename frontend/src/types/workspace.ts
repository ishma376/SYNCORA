
// Available workspace navigation tabs.
export type WorkspaceTab = 'dashboard' | 'reports' | 'notes';

// Common information shared by every dashboard widget.
interface BaseWidget {
    id: string;
    title: string;
}

// KPI widget: displays an important value.
export interface KPIWidget extends BaseWidget {
    type: 'kpi';
    label: string;
    value: number;
}

// Chart widget: stores chart data.
export interface ChartWidget extends BaseWidget {
    type: 'chart';
    chartType: 'bar' | 'line' | 'pie';
    data: {
        label: string;
        value: number;
    }[];
}

// Table widget: stores rows and columns.
export interface TableWidget extends BaseWidget {
    type: 'table';
    columns: string[];
    rows: Record<string, string>[];
}

// Text widget: stores editable text.
export interface TextWidget extends BaseWidget {
    type: 'text';
    content: string;
}

// All supported dashboard widget types.
export type DashboardWidget =
    | KPIWidget
    | ChartWidget
    | TableWidget
    | TextWidget;

// A temporary calculation created by the user.
export interface WorkspaceCalculation {
    id: string;
    label: string;
    expression: string;
    result: number | null;
    status: 'draft' | 'calculated';
}

// Information about an unfinished workflow.
export interface WorkflowDraft {
    formData: Record<string, string>;
    completedActions: string[];
}

// Information about the workspace that SYNCORA remembers.
export interface WorkspaceState {
    workspace: string;
    activeTab: WorkspaceTab;
    workflowStep: number;
    unsavedText: string;

    // Dashboard builder state.
    widgets: DashboardWidget[];
    selectedWidgetId: string | null;

    // Temporary calculations.
    calculations: WorkspaceCalculation[];

    // Partially completed workflow.
    workflowDraft: WorkflowDraft;
}

// Device-specific state is kept separate from shared workspace state.
export interface WorkspaceDeviceState {
    scrollX: number;
    scrollY: number;
    focusedElementId: string | null;
}

// Initial workspace state when no previous workspace is available.
export const initialWorkspaceState: WorkspaceState = {
    workspace: 'My Workspace',
    activeTab: 'dashboard',
    workflowStep: 1,
    unsavedText: '',

    widgets: [],
    selectedWidgetId: null,

    calculations: [],

    workflowDraft: {
        formData: {},
        completedActions: []
    }
};
