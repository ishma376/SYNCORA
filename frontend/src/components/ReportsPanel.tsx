import {
    ChartColumn,
    Calculator,
    CircleCheck,
    Download,
    FileText,
    LayoutGrid,
    Printer,
    ShieldCheck,
    TrendingUp,
    Wifi,
    TriangleAlert
} from 'lucide-react';

import type {
    DashboardWidget,
    WorkflowDraft,
    WorkspaceCalculation
} from '../types/workspace';

import './ReportsPanel.css';

interface ReportsPanelProps {
    workflowStep: number;
    widgets: DashboardWidget[];
    calculations: WorkspaceCalculation[];
    workflowDraft: WorkflowDraft;
    unsavedText: string;
    connectionStatus: 'online' | 'offline' | 'reconnecting';
    conflictCount: number;
}

const TASKS_TOTAL = 4;

function csvCell(value: string | number) {
    return `"${String(value).replace(/"/g, '""')}"`;
}

function ReportsPanel({
    workflowStep,
    widgets,
    calculations,
    workflowDraft,
    unsavedText,
    connectionStatus,
    conflictCount
}: ReportsPanelProps) {
    const workflowPercent = Math.round((workflowStep / 3) * 100);
    const tasksDone = workflowDraft.completedActions.length;
    const taskPercent = Math.round((tasksDone / TASKS_TOTAL) * 100);
    const words = unsavedText.trim() ? unsavedText.trim().split(/\s+/).length : 0;
    const calculated = calculations.filter((item) => item.status === 'calculated').length;

    const typeCounts = [
        { label: 'KPI', count: widgets.filter((w) => w.type === 'kpi').length },
        { label: 'Chart', count: widgets.filter((w) => w.type === 'chart').length },
        { label: 'Table', count: widgets.filter((w) => w.type === 'table').length },
        { label: 'Text', count: widgets.filter((w) => w.type === 'text').length }
    ];
    const typeMax = Math.max(...typeCounts.map((item) => item.count), 1);

    const generatedAt = new Date().toLocaleString();

    function downloadCsv() {
        const rows: (string | number)[][] = [
            ['Section', 'Item', 'Value'],
            ['Workflow', 'Current step', `${workflowStep} of 3`],
            ['Workflow', 'Progress', `${workflowPercent}%`],
            ['Workflow', 'Tasks completed', `${tasksDone} of ${TASKS_TOTAL}`],
            ['Dashboard', 'Components', widgets.length],
            ...typeCounts.map((item) => ['Dashboard', `${item.label} components`, item.count]),
            ['Calculations', 'Total', calculations.length],
            ['Calculations', 'Calculated', calculated],
            ...calculations.map((item) => [
                'Calculation',
                `${item.label} (${item.expression || 'empty'})`,
                item.result ?? 'not calculated'
            ]),
            ['Notes', 'Word count', words],
            ['System', 'Connection', connectionStatus],
            ['System', 'Open conflicts', conflictCount]
        ];

        const csv = rows.map((row) => row.map(csvCell).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'syncora-workspace-report.csv';
        link.click();
        URL.revokeObjectURL(url);
    }

    return (
        <section className="report-root">
            {/* ---------- Header ---------- */}
            <div className="report-head">
                <div>
                    <p className="report-eyebrow">WORKSPACE REPORT</p>
                    <h2>Reports</h2>
                    <p className="report-sub">
                        A live summary of your workspace · Generated {generatedAt}
                    </p>
                </div>

                <div className="report-actions">
                    <button className="sy-btn sy-btn--white sy-btn--sm" onClick={() => window.print()}>
                        <Printer size={15} /> Print / PDF
                    </button>
                    <button className="sy-btn sy-btn--sm" onClick={downloadCsv}>
                        <Download size={15} /> Download CSV
                    </button>
                </div>
            </div>

            {/* ---------- KPI row ---------- */}
            <div className="report-kpis">
                <article className="report-kpi k-orange">
                    <span className="k-icon"><TrendingUp size={20} /></span>
                    <small>Workflow progress</small>
                    <strong>{workflowPercent}%</strong>
                    <em>Step {workflowStep} of 3</em>
                </article>
                <article className="report-kpi k-purple">
                    <span className="k-icon"><LayoutGrid size={20} /></span>
                    <small>Dashboard components</small>
                    <strong>{widgets.length}</strong>
                    <em>{typeCounts.filter((item) => item.count > 0).length} types in use</em>
                </article>
                <article className="report-kpi k-lilac">
                    <span className="k-icon"><Calculator size={20} /></span>
                    <small>Calculations</small>
                    <strong>{calculations.length}</strong>
                    <em>{calculated} calculated</em>
                </article>
                <article className="report-kpi k-yellow">
                    <span className="k-icon"><FileText size={20} /></span>
                    <small>Notes</small>
                    <strong>{words}</strong>
                    <em>words written</em>
                </article>
            </div>

            {/* ---------- Charts ---------- */}
            <div className="report-grid">
                <article className="report-card">
                    <h3><CircleCheck size={18} /> Workflow completion</h3>

                    <div className="report-ring-row">
                        <div
                            className="report-ring"
                            style={{ background: `conic-gradient(#F94500 ${workflowPercent * 3.6}deg, #e4dcee 0)` }}
                        >
                            <span>{workflowPercent}%</span>
                        </div>

                        <div className="report-meters">
                            <div>
                                <div className="meter-label">
                                    <span>Workflow steps</span><b>{workflowStep}/3</b>
                                </div>
                                <div className="meter"><i style={{ width: `${workflowPercent}%` }} /></div>
                            </div>
                            <div>
                                <div className="meter-label">
                                    <span>Task checklist</span><b>{tasksDone}/{TASKS_TOTAL}</b>
                                </div>
                                <div className="meter alt"><i style={{ width: `${taskPercent}%` }} /></div>
                            </div>
                        </div>
                    </div>
                </article>

                <article className="report-card">
                    <h3><ChartColumn size={18} /> Components by type</h3>

                    <div className="report-bars">
                        {typeCounts.map((item) => (
                            <div className="report-bar-row" key={item.label}>
                                <span>{item.label}</span>
                                <div className="report-bar-track">
                                    <i style={{ width: `${(item.count / typeMax) * 100}%` }} />
                                </div>
                                <b>{item.count}</b>
                            </div>
                        ))}
                    </div>
                </article>
            </div>

            {/* ---------- Calculations table ---------- */}
            <article className="report-card">
                <h3><Calculator size={18} /> Calculation log</h3>

                {calculations.length === 0 ? (
                    <p className="report-empty">
                        No calculations yet. Add one from the Dashboard tab.
                    </p>
                ) : (
                    <div className="report-table-wrap">
                        <table className="report-table">
                            <thead>
                                <tr>
                                    <th>Name</th>
                                    <th>Expression</th>
                                    <th>Result</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {calculations.map((item) => (
                                    <tr key={item.id}>
                                        <td>{item.label}</td>
                                        <td><code>{item.expression || '—'}</code></td>
                                        <td>{item.result ?? '—'}</td>
                                        <td>
                                            <span className={`pill ${item.status}`}>{item.status}</span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </article>

            {/* ---------- Bottom row ---------- */}
            <div className="report-grid">
                <article className="report-card">
                    <h3><FileText size={18} /> Notes summary</h3>
                    <div className="report-note">
                        {unsavedText.trim()
                            ? unsavedText.trim().substring(0, 220) + (unsavedText.length > 220 ? '…' : '')
                            : 'No notes written yet.'}
                    </div>
                </article>

                <article className="report-card">
                    <h3><ShieldCheck size={18} /> System health</h3>
                    <ul className="report-health">
                        <li>
                            <Wifi size={16} /> Connection
                            <span className={`pill ${connectionStatus}`}>{connectionStatus}</span>
                        </li>
                        <li>
                            {conflictCount > 0 ? <TriangleAlert size={16} /> : <ShieldCheck size={16} />}
                            Sync conflicts
                            <span className={`pill ${conflictCount > 0 ? 'offline' : 'online'}`}>
                                {conflictCount > 0 ? `${conflictCount} open` : 'none'}
                            </span>
                        </li>
                    </ul>
                </article>
            </div>
        </section>
    );
}

export default ReportsPanel;
