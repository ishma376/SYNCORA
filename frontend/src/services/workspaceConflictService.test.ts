import { describe, it, expect } from 'vitest';
import {
    detectWorkspaceConflicts,
    type SyncWorkspaceState
} from './workspaceConflictService';

const baseline: SyncWorkspaceState = {
    activeTab: 'notes',
    workflowStep: 1,
    unsavedText: 'original',
    widgets: [],
    selectedWidgetId: null,
    calculations: [],
    workflowDraft: { formData: {}, completedActions: [] }
};

describe('detectWorkspaceConflicts', () => {

    it('accepts the remote change when this device edited nothing', () => {
        const remote = { ...baseline, unsavedText: 'from chrome' };

        const result = detectWorkspaceConflicts(
            baseline, { ...baseline }, remote, 'device-b', 5
        );

        expect(result.conflicts).toHaveLength(0);
        expect(result.mergedState.unsavedText).toBe('from chrome');
    });

    it('reports a conflict when both devices edit the same field', () => {
        const result = detectWorkspaceConflicts(
            baseline,
            { ...baseline, unsavedText: 'mine' },
            { ...baseline, unsavedText: 'theirs' },
            'device-b', 6
        );

        expect(result.conflicts).toHaveLength(1);
        expect(result.conflicts[0].field).toBe('unsavedText');
        expect(result.conflicts[0].localValue).toBe('mine');
        expect(result.conflicts[0].serverValue).toBe('theirs');
        expect(result.mergedState.unsavedText).toBe('mine');
    });

    it('merges automatically when different fields were edited', () => {
        const result = detectWorkspaceConflicts(
            baseline,
            { ...baseline, workflowStep: 3 },
            { ...baseline, unsavedText: 'theirs' },
            'device-b', 7
        );

        expect(result.conflicts).toHaveLength(0);
        expect(result.mergedState.workflowStep).toBe(3);
        expect(result.mergedState.unsavedText).toBe('theirs');
    });

    it('does not report a conflict when both made the same change', () => {
        const result = detectWorkspaceConflicts(
            baseline,
            { ...baseline, unsavedText: 'same' },
            { ...baseline, unsavedText: 'same' },
            'device-b', 8
        );

        expect(result.conflicts).toHaveLength(0);
        expect(result.mergedState.unsavedText).toBe('same');
    });

    it('keeps a local-only change', () => {
        const result = detectWorkspaceConflicts(
            baseline,
            { ...baseline, activeTab: 'reports' },
            { ...baseline },
            'device-b', 9
        );

        expect(result.conflicts).toHaveLength(0);
        expect(result.mergedState.activeTab).toBe('reports');
    });

    it('detects conflicts inside nested workflow data', () => {
        const result = detectWorkspaceConflicts(
            baseline,
            { ...baseline, workflowDraft: { formData: { a: '1' }, completedActions: [] } },
            { ...baseline, workflowDraft: { formData: { a: '2' }, completedActions: [] } },
            'device-b', 10
        );

        expect(result.conflicts.map(c => c.field)).toEqual(['workflowDraft']);
    });

    it('reports every conflicting field at once', () => {
        const result = detectWorkspaceConflicts(
            baseline,
            { ...baseline, unsavedText: 'm', workflowStep: 2 },
            { ...baseline, unsavedText: 't', workflowStep: 3 },
            'device-b', 11
        );

        expect(result.conflicts.map(c => c.field).sort())
            .toEqual(['unsavedText', 'workflowStep']);
    });
});
