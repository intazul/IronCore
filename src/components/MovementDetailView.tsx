import { Exercise, UserSettings } from '../types/fitness';
import {
  formatWeight,
  getExerciseTargetedArea,
  getTargetRepsWithBonus,
} from '../utils/equipment';
import { MUSCLE_SHADE_PALETTE } from './BodyAnatomy2D';
import { ExerciseVisual } from './ExerciseVisual';

interface MovementDetailViewProps {
  exercise: Exercise;
  settings: UserSettings;
  dailyRepBonus: number;
}

export function MovementDetailView({
  exercise,
  settings,
  dailyRepBonus,
}: MovementDetailViewProps) {
  const targetReps = getTargetRepsWithBonus(exercise.defaultReps, dailyRepBonus);
  const prescribedKg =
    exercise.equipmentType === 'plate'
      ? settings.selectedPlateWeightKg
      : exercise.equipmentType === 'dumbbell'
        ? settings.selectedDumbbellWeightKg
        : exercise.defaultTargetWeightKg;

  return (
    <div className="w-full space-y-5 pb-10">
      <div className="space-y-1 pb-3 border-b border-[var(--border-hairline)]">
        <div className="flex items-center gap-1.5 text-[11px] font-mono-tabular text-[var(--text-muted)] truncate">
          <span
            className="w-1 h-3 rounded-full shrink-0"
            style={{ backgroundColor: MUSCLE_SHADE_PALETTE[exercise.muscleGroup].primary }}
          />
          <span className="truncate">
            {getExerciseTargetedArea(exercise)} · {exercise.equipmentType} · {exercise.tempo}
          </span>
        </div>
        <h1 className="font-display text-xl font-semibold text-[var(--text-primary)]">
          {exercise.name}
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          {exercise.equipmentType === 'bodyweight'
            ? `Bodyweight · ${exercise.defaultSets} × ${targetReps} reps`
            : `${formatWeight(prescribedKg, settings.unit)} · ${exercise.defaultSets} × ${targetReps} reps`}
          {exercise.secondaryMuscles.length > 0
            ? ` · Secondary: ${exercise.secondaryMuscles.join(', ')}`
            : ''}
        </p>
      </div>

      <ExerciseVisual exercise={exercise} theme={settings.theme} />

      <div className="rounded-2xl iron-card p-4 space-y-4 text-xs leading-relaxed">
        <div>
          <h2 className="font-display text-sm font-semibold text-[var(--text-primary)] mb-1.5">
            01. Setup & Alignment
          </h2>
          <ol className="space-y-1 text-[var(--text-secondary)] list-decimal list-inside">
            {exercise.setupSteps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </div>

        <div>
          <h2 className="font-display text-sm font-semibold text-[var(--text-primary)] mb-1.5">
            02. Execution & Range
          </h2>
          <ol className="space-y-1 text-[var(--text-secondary)] list-decimal list-inside">
            {exercise.executionSteps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </div>

        <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          <div className="font-semibold text-[var(--text-primary)] mb-0.5">Breathing Cue</div>
          <p className="text-[var(--text-secondary)]">{exercise.breathingCue}</p>
        </div>

        <div>
          <h2 className="font-display text-sm font-semibold text-[var(--text-primary)] mb-1.5">
            03. Faults to Avoid
          </h2>
          <ul className="space-y-1 text-[var(--text-secondary)] list-disc list-inside">
            {exercise.commonMistakes.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
