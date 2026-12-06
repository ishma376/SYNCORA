import type { CSSProperties } from 'react';

import './WidgetChart.css';

export interface ChartPoint {
    label: string;
    value: number;
}

interface WidgetChartProps {
    chartType: 'bar' | 'line' | 'pie';
    data: ChartPoint[];
}

const CHART_COLORS = [
    '#F94500',
    '#23003F',
    '#BCACCE',
    '#D9D47A',
    '#8D7AA3',
    '#B93200'
];

// Draws bar, line and pie charts using only CSS / SVG (no extra library needed).
function WidgetChart({ chartType, data }: WidgetChartProps) {
    if (data.length === 0) {
        return <p className="wc-empty">No data points yet.</p>;
    }

    const values = data.map((point) => Number(point.value) || 0);
    const max = Math.max(...values, 1);
    const total = values.reduce((sum, value) => sum + Math.max(value, 0), 0);

    if (chartType === 'pie') {
        let angle = 0;
        const slices = data.map((_, index) => {
            const share = total > 0 ? (Math.max(values[index], 0) / total) * 360 : 0;
            const slice = `${CHART_COLORS[index % CHART_COLORS.length]} ${angle}deg ${angle + share}deg`;
            angle += share;
            return slice;
        });

        return (
            <div className="wc-pie-wrap">
                <div
                    className="wc-pie"
                    style={{
                        background:
                            total > 0
                                ? `conic-gradient(${slices.join(', ')})`
                                : '#e4dcee'
                    }}
                />
                <ul className="wc-legend">
                    {data.map((point, index) => (
                        <li key={`${point.label}-${index}`}>
                            <i style={{ background: CHART_COLORS[index % CHART_COLORS.length] }} />
                            {point.label}
                            <b>{values[index]}</b>
                        </li>
                    ))}
                </ul>
            </div>
        );
    }

    if (chartType === 'line') {
        const width = 300;
        const height = 130;
        const stepX = data.length > 1 ? width / (data.length - 1) : 0;
        const points = values.map((value, index) => {
            const x = data.length > 1 ? index * stepX : width / 2;
            const y = height - (Math.max(value, 0) / max) * (height - 14) - 4;
            return { x, y };
        });
        const path = points.map((point) => `${point.x},${point.y}`).join(' ');

        return (
            <div className="wc-line">
                <svg viewBox={`-8 -6 ${width + 16} ${height + 12}`} preserveAspectRatio="none">
                    <polyline
                        points={`0,${height} ${path} ${width},${height}`}
                        fill="rgba(249,69,0,0.15)"
                        stroke="none"
                    />
                    <polyline
                        points={path}
                        fill="none"
                        stroke="#F94500"
                        strokeWidth="4"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                    />
                    {points.map((point, index) => (
                        <circle
                            key={index}
                            cx={point.x}
                            cy={point.y}
                            r="6"
                            fill="#FFFDB4"
                            stroke="#23003F"
                            strokeWidth="3"
                        />
                    ))}
                </svg>
                <div className="wc-line-labels">
                    {data.map((point, index) => (
                        <span key={`${point.label}-${index}`}>{point.label}</span>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="wc-bars">
            {data.map((point, index) => (
                <div
                    className="wc-bar-col"
                    key={`${point.label}-${index}`}
                    style={{ '--h': `${(Math.max(values[index], 0) / max) * 100}%` } as CSSProperties}
                >
                    <span className="wc-bar-value">{values[index]}</span>
                    <div className="wc-bar-track">
                        <div
                            className="wc-bar"
                            style={{ background: CHART_COLORS[index % 2 === 0 ? 0 : 1] }}
                        />
                    </div>
                    <span className="wc-bar-label">{point.label}</span>
                </div>
            ))}
        </div>
    );
}

export default WidgetChart;
