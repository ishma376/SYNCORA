import './BrandMark.css';
// Shared SYNCORA brand mark (asterisk from the landing-page reference).

interface AsteriskProps {
    size?: number;
    color?: string;
    className?: string;
}

export function Asterisk({
    size = 24,
    color = 'currentColor',
    className
}: AsteriskProps) {
    return (
        <svg
            className={className}
            width={size}
            height={size}
            viewBox="0 0 100 100"
            aria-hidden="true"
        >
            {[0, 45, 90, 135].map((angle) => (
                <rect
                    key={angle}
                    x="42"
                    y="3"
                    width="16"
                    height="94"
                    fill={color}
                    transform={`rotate(${angle} 50 50)`}
                />
            ))}
        </svg>
    );
}

interface BrandLogoProps {
    // "dark" = purple text (for light backgrounds), "light" = yellow text (for dark backgrounds)
    tone?: 'dark' | 'light';
    className?: string;
}

export function BrandLogo({ tone = 'dark', className = '' }: BrandLogoProps) {
    return (
        <div className={`sy-logo sy-logo--${tone} ${className}`}>
            <span className="sy-logo-badge">
                <Asterisk size={20} />
            </span>
            <span className="sy-logo-text">SYNCORA</span>
        </div>
    );
}
