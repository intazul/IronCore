import { useId } from 'react';

interface EcgPulseLineProps {
  className?: string;
  strokeColor?: string;
  height?: number;
  speedSec?: number;
  label?: string;
}

export function EcgPulseLine({
  className = '',
  strokeColor = '#10B981',
  height = 24,
  speedSec = 2.4,
  label,
}: EcgPulseLineProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `ecg-grad-${uid}`;
  const glowId = `ecg-glow-${uid}`;

  // Clean medical P-Q-R-S-T electrocardiogram waveform across 0..160
  const wavePath =
    'M 0 14 L 22 14 L 28 14 Q 32 10 36 14 L 44 14 L 47 16.5 L 52 2.5 L 56.5 24 L 60.5 11.5 L 64 14 L 74 14 Q 80 8.5 86 14 L 116 14 Q 120 10.5 124 14 L 132 14 L 135 16 L 139 4 L 143 22.5 L 146.5 12 L 150 14 L 160 14';

  return (
    <div className={`inline-flex items-center gap-2 min-w-0 ${className}`} aria-hidden={!label}>
      <svg
        viewBox="0 0 160 28"
        style={{ height }}
        className="w-full max-w-[132px] overflow-visible shrink-0"
        role={label ? 'img' : undefined}
        aria-label={label}
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.15" />
            <stop offset="45%" stopColor={strokeColor} stopOpacity="0.9" />
            <stop offset="85%" stopColor={strokeColor} stopOpacity="1" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.95" />
          </linearGradient>
          <filter id={glowId} x="-15%" y="-35%" width="130%" height="170%">
            <feGaussianBlur stdDeviation="1.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle resting baseline trace */}
        <path
          d={wavePath}
          fill="none"
          stroke={strokeColor}
          strokeOpacity="0.18"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Animated sweeping ECG pulse */}
        <path
          d={wavePath}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter={`url(#${glowId})`}
          className="ecg-sweep-path"
          style={{ animationDuration: `${speedSec}s` }}
        />
      </svg>

      {label && (
        <span className="text-[10px] font-mono-tabular text-[var(--text-secondary)] whitespace-nowrap">
          {label}
        </span>
      )}
    </div>
  );
}
