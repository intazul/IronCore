import { ContrastTheme, Exercise } from '../types/fitness';
import { ExerciseMedia } from './ExerciseMedia';

interface ExerciseVisualProps {
  exercise: Exercise;
  theme?: ContrastTheme;
  compact?: boolean;
}

export function ExerciseVisual({ exercise, compact = false }: ExerciseVisualProps) {
  const startCue =
    exercise.positionCues?.start ||
    exercise.setupSteps[0] ||
    'Establish stacked joint alignment and brace your trunk.';
  const peakCue =
    exercise.positionCues?.peak ||
    exercise.executionSteps[exercise.executionSteps.length - 1] ||
    'Reach full controlled contraction and pause briefly before returning.';

  return (
    <div className="rounded-2xl iron-card overflow-hidden flex flex-col">
      {/* Main Visual Frame */}
      <div className="relative bg-white">
        <div className={compact ? 'aspect-[4/3] w-full' : 'aspect-[4/3] w-full'}>
          <ExerciseMedia exercise={exercise} variant="detail" />
        </div>
      </div>

      {/* Position Cues Footer */}
      <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
        <div className="p-3.5 space-y-1">
          <div className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-primary)]">
            01 · Start Position
          </div>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{startCue}</p>
        </div>
        <div className="p-3.5 space-y-1">
          <div className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-primary)]">
            02 · Peak Contraction
          </div>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{peakCue}</p>
        </div>
      </div>
    </div>
  );
}
