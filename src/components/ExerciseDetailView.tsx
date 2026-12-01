import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Plus,
  Minus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Timer,
  RotateCcw,
  Activity,
  TrendingUp,
  Layers,
  Award,
} from 'lucide-react';
import {
  Exercise,
  HistoricalSession,
  RoutineExerciseItem,
  UserSettings,
} from '../types/fitness';
import {
  calculateE1RM,
  calculatePlateLoadout,
  findClosestDumbbellKg,
  formatWeight,
  getExerciseTargetedArea,
  getProgressiveTarget,
  getStrengthRank,
  toDisplayWeight,
} from '../utils/equipment';
import { triggerHaptic } from '../utils/haptics';
import { MUSCLE_SHADE_PALETTE } from './BodyAnatomy2D';
import { ExerciseVisual } from './ExerciseVisual';
import { PlateLoadoutVisual } from './PlateLoadoutVisual';

interface ExerciseDetailViewProps {
  routineItem: RoutineExerciseItem;
  exercise: Exercise;
  settings: UserSettings;
  history: HistoricalSession[];
  dailyRepBonus: number;
  onToggleSetComplete: (routineItemId: string, setId: string) => void;
  onUpdateExerciseWeight: (routineItemId: string, weightKg: number) => void;
  onUpdateSetReps: (routineItemId: string, setId: string, reps: number) => void;
  onUpdateNotes: (routineItemId: string, notes: string) => void;
  onAddSet: (routineItemId: string) => void;
  onToggleSuperset: (routineItemId: string) => void;
  onRemoveExercise: (routineItemId: string) => void;
  onPrevExercise?: () => void;
  onNextExercise?: () => void;
  hasPrev: boolean;
  hasNext: boolean;
  onStartRestTimer: (seconds: number) => void;
  restSecondsLeft: number;
  onBack: () => void;
}

export function ExerciseDetailView({
  routineItem,
  exercise,
  settings,
  history,
  dailyRepBonus,
  onToggleSetComplete,
  onUpdateExerciseWeight,
  onUpdateSetReps,
  onUpdateNotes,
  onAddSet,
  onToggleSuperset,
  onRemoveExercise,
  onPrevExercise,
  onNextExercise,
  hasPrev,
  hasNext,
  onStartRestTimer,
  restSecondsLeft,
  onBack,
}: ExerciseDetailViewProps) {
  const [activeTab, setActiveTab] = useState<'log' | 'howto'>('log');
  const [metronomeOn, setMetronomeOn] = useState(false);
  const [tempoSecond, setTempoSecond] = useState(0);
  const [restPresetSec, setRestPresetSec] = useState(90);

  useEffect(() => {
    setActiveTab('log');
    setMetronomeOn(false);
    setTempoSecond(0);
  }, [routineItem.id]);

  // 5-second cadence cycle: 0..2 Eccentric (3s), 3 Pause (1s), 4 Drive (1s)
  useEffect(() => {
    if (!metronomeOn) return;
    const interval = window.setInterval(() => {
      setTempoSecond((prev) => {
        const next = (prev + 1) % 5;
        triggerHaptic(next === 4 ? 'complete' : 'tap', {
          hapticsEnabled: settings.hapticsEnabled,
          soundEnabled: settings.soundEnabled,
        });
        return next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [metronomeOn, settings.hapticsEnabled, settings.soundEnabled]);

  const tempoPhaseLabel =
    tempoSecond < 3
      ? `Lower (${3 - tempoSecond}s)`
      : tempoSecond === 3
        ? 'Pause (1s)'
        : 'Drive Up';

  const doneSets = routineItem.sets.filter((s) => s.completed);
  const totalRepsDone = doneSets.reduce((sum, s) => sum + s.reps, 0);
  const totalVolumeKg = doneSets.reduce(
    (sum, s) => sum + (s.weightKg > 0 ? s.weightKg : 0) * s.reps,
    0
  );
  const sessionBestE1rmKg = doneSets.reduce(
    (max, s) => Math.max(max, calculateE1RM(s.weightKg, s.reps)),
    0
  );

  const progressive = useMemo(
    () => getProgressiveTarget(exercise.id, history),
    [exercise.id, history]
  );

  const effectiveBestE1rm = Math.max(sessionBestE1rmKg, progressive.bestE1rmKg);
  const strengthRank = useMemo(
    () => getStrengthRank(effectiveBestE1rm, settings.bodyweightKg || 78, exercise.equipmentType),
    [effectiveBestE1rm, settings.bodyweightKg, exercise.equipmentType]
  );

  const isNewPR =
    progressive.bestE1rmKg > 0 && sessionBestE1rmKg > progressive.bestE1rmKg;

  const exerciseWeightKg = routineItem.prescribedWeightKg;
  const weightStepKg = exercise.equipmentType === 'plate' || exercise.equipmentType === 'dumbbell' ? 2.5 : 2.5;

  return (
    <div className="max-w-[1160px] w-full mx-auto space-y-6 pb-10">
      {/* Sub-header Navigation & Muscle Target Cue */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-hairline)]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)] font-medium">
              <span
                className="w-1 h-3 rounded-full shrink-0"
                style={{ backgroundColor: MUSCLE_SHADE_PALETTE[exercise.muscleGroup].primary }}
              />
              Target: {getExerciseTargetedArea(exercise)}
            </span>
            {exercise.secondaryMuscles.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>Secondary: {exercise.secondaryMuscles.join(', ')}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="capitalize">{exercise.equipmentType}</span>
            {strengthRank.ratio > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[var(--text-primary)] font-mono-tabular">
                  <Award className="w-3 h-3" />
                  {strengthRank.tier} ({strengthRank.ratio}× BW)
                </span>
              </>
            )}
            {progressive.bestE1rmKg > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[var(--text-primary)] font-mono-tabular">
                  <TrendingUp className="w-3 h-3" />
                  {isNewPR
                    ? `NEW PR ${formatWeight(sessionBestE1rmKg, settings.unit)}`
                    : `PR ${formatWeight(progressive.bestE1rmKg, settings.unit)}`}
                </span>
              </>
            )}
          </div>
          <h1 className="mt-1 font-display text-xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)] truncate whitespace-nowrap">
            {exercise.name}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onToggleSuperset(routineItem.id)}
            className={`h-9 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              routineItem.supersetGroup
                ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>
              {routineItem.supersetGroup ? `Superset ${routineItem.supersetGroup}` : 'Superset'}
            </span>
          </button>

          <button
            type="button"
            disabled={!hasPrev}
            onClick={onPrevExercise}
            aria-label="Previous exercise"
            className="h-9 w-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-primary)] disabled:opacity-30 hover:border-[var(--border-strong)] transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!hasNext}
            onClick={onNextExercise}
            aria-label="Next exercise"
            className="h-9 w-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-primary)] disabled:opacity-30 hover:border-[var(--border-strong)] transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Positions + 3D Muscle Target + Performance Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-6">
          <ExerciseVisual exercise={exercise} theme={settings.theme} />
        </div>

        <div className="lg:col-span-6 flex flex-col justify-between gap-4 rounded-2xl iron-card p-5">
          {/* 2x2 Performance KPIs */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] min-w-0">
              <div className="text-[11px] text-[var(--text-muted)] truncate whitespace-nowrap">
                Sets Done
              </div>
              <div className="mt-0.5 font-mono-tabular text-base font-semibold text-[var(--text-primary)] truncate whitespace-nowrap">
                {doneSets.length} / {routineItem.sets.length}
              </div>
            </div>
            <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] min-w-0">
              <div className="text-[11px] text-[var(--text-muted)] truncate whitespace-nowrap">
                Reps Done
              </div>
              <div className="mt-0.5 font-mono-tabular text-base font-semibold text-[var(--text-primary)] truncate whitespace-nowrap">
                {totalRepsDone} reps
              </div>
            </div>
            <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] min-w-0">
              <div className="text-[11px] text-[var(--text-muted)] truncate whitespace-nowrap">
                Volume Lifted
              </div>
              <div className="mt-0.5 font-mono-tabular text-base font-semibold text-[var(--text-primary)] truncate whitespace-nowrap">
                {Math.round(toDisplayWeight(totalVolumeKg, settings.unit)).toLocaleString()}{' '}
                {settings.unit}
              </div>
            </div>
            <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] min-w-0">
              <div className="text-[11px] text-[var(--text-muted)] truncate whitespace-nowrap">
                Daily Rep Progression
              </div>
              <div className="mt-0.5 font-mono-tabular text-base font-semibold text-[var(--text-primary)] truncate whitespace-nowrap">
                {dailyRepBonus > 0 ? `+${dailyRepBonus} rep/day` : '+1 rep tomorrow'}
              </div>
            </div>
          </div>

          {/* Single Equipment Loadout + Warm-Up Ramp */}
          <div className="pt-3 border-t border-[var(--border-hairline)] space-y-3">
            <div>
              <div className="text-[11px] text-[var(--text-muted)] mb-1.5 truncate whitespace-nowrap">
                Equipment Loadout (Applies to All Sets)
              </div>
              <PlateLoadoutVisual
                weightKg={exerciseWeightKg}
                equipmentType={exercise.equipmentType}
                equipment={settings.equipment}
                unit={settings.unit}
              />
            </div>

            {exercise.equipmentType !== 'bodyweight' &&
              exercise.equipmentType !== 'plate' &&
              exerciseWeightKg > 0 && (
                <div className="pt-2 border-t border-[var(--border-hairline)]">
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mb-1.5">
                    <span className="truncate whitespace-nowrap">Warm-Up Sets</span>
                    <span className="font-mono-tabular whitespace-nowrap">50% · 70% · 85%</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                    {[
                      { pct: 0.5, reps: 8 },
                      { pct: 0.7, reps: 5 },
                      { pct: 0.85, reps: 3 },
                    ].map((w, idx) => {
                      const rawKg = exerciseWeightKg * w.pct;
                      const matchedKg =
                        exercise.equipmentType === 'barbell'
                          ? calculatePlateLoadout(rawKg, settings.equipment).achievableWeightKg
                          : findClosestDumbbellKg(rawKg, settings.equipment.availableDumbbellsKg);
                      return (
                        <span
                          key={idx}
                          className="px-2 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-center whitespace-nowrap truncate"
                        >
                          {formatWeight(matchedKg, settings.unit)} × {w.reps}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

            {/* Haptic / Audio Tempo Metronome */}
            <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] text-[var(--text-muted)] truncate whitespace-nowrap">
                  Tempo Metronome
                </div>
                <div className="font-mono-tabular text-xs font-medium text-[var(--text-primary)] truncate whitespace-nowrap">
                  {metronomeOn ? tempoPhaseLabel : `Cadence ${exercise.tempo}`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMetronomeOn((v) => !v);
                  setTempoSecond(0);
                }}
                className={`h-9 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  metronomeOn
                    ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                <span>{metronomeOn ? 'Stop Tempo' : 'Start Tempo'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tab Bar + Multi-Preset Rest Timer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] self-start">
          <button
            type="button"
            onClick={() => setActiveTab('log')}
            className={`h-8 px-3.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'log'
                ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Tick Sets
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('howto')}
            className={`h-8 px-3.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'howto'
                ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            How To & Form
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {[60, 90, 120, 180].map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => {
                setRestPresetSec(sec);
                onStartRestTimer(sec);
              }}
              className={`h-8 px-2.5 rounded-lg border font-mono-tabular text-[11px] whitespace-nowrap cursor-pointer transition-colors ${
                restPresetSec === sec && restSecondsLeft > 0
                  ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {sec}s
            </button>
          ))}

          {restSecondsLeft > 0 ? (
            <button
              type="button"
              onClick={() => onStartRestTimer(0)}
              className="h-8 px-3 rounded-lg bg-[var(--accent-bg)] text-[var(--accent-fg)] font-mono-tabular text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>
                {Math.floor(restSecondsLeft / 60)}:
                {String(restSecondsLeft % 60).padStart(2, '0')}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onStartRestTimer(restPresetSec)}
              className="h-8 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Timer className="w-3.5 h-3.5" />
              <span>Start {restPresetSec}s</span>
            </button>
          )}
        </div>
      </div>

      {/* Content Area: Simple Single-Weight + Set Tick Rows OR How-To */}
      {activeTab === 'log' ? (
        <div className="rounded-2xl iron-card p-4 sm:p-6 space-y-4">
          {/* Single Exercise Weight Bar (No per-set weight clutter) */}
          {exercise.equipmentType !== 'bodyweight' && (
            <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] text-[var(--text-muted)] truncate whitespace-nowrap">
                  Working Weight (One Setting for All Sets)
                </div>
                <div className="font-mono-tabular text-sm sm:text-base font-semibold text-[var(--text-primary)] whitespace-nowrap">
                  {formatWeight(exerciseWeightKg, settings.unit)}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  aria-label="Decrease exercise weight"
                  onClick={() =>
                    onUpdateExerciseWeight(
                      routineItem.id,
                      Math.max(2.5, exerciseWeightKg - weightStepKg)
                    )
                  }
                  className="h-9 w-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Increase exercise weight"
                  onClick={() =>
                    onUpdateExerciseWeight(routineItem.id, exerciseWeightKg + weightStepKg)
                  }
                  className="h-9 w-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Clean One-Tap Set Tick Rows */}
          <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
            {routineItem.sets.map((set, idx) => (
              <div
                key={set.id}
                className={`px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                  set.completed ? 'bg-[var(--bg-surface-subtle)]/75' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-tabular text-xs font-semibold text-[var(--text-secondary)] whitespace-nowrap">
                    Set {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`Decrease reps for set ${idx + 1}`}
                      onClick={() =>
                        onUpdateSetReps(routineItem.id, set.id, Math.max(1, set.reps - 1))
                      }
                      className="w-7 h-7 rounded-md border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)] px-2 whitespace-nowrap">
                      {set.reps} reps
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase reps for set ${idx + 1}`}
                      onClick={() => onUpdateSetReps(routineItem.id, set.id, set.reps + 1)}
                      className="w-7 h-7 rounded-md border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  {dailyRepBonus > 0 && (
                    <span className="hidden sm:inline font-mono-tabular text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                      (+{dailyRepBonus} daily)
                    </span>
                  )}
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => {
                    const willComplete = !set.completed;
                    onToggleSetComplete(routineItem.id, set.id);
                    if (willComplete) {
                      onStartRestTimer(restPresetSec);
                    }
                  }}
                  aria-label={set.completed ? 'Mark set incomplete' : 'Complete set'}
                  className={`h-10 px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    set.completed
                      ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                  }`}
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>{set.completed ? 'Done' : 'Tick'}</span>
                </motion.button>
              </div>
            ))}
          </div>

          {/* Setup Note */}
          <div>
            <input
              type="text"
              value={routineItem.notes || ''}
              onChange={(e) => onUpdateNotes(routineItem.id, e.target.value)}
              placeholder="Form cue or setup note (e.g. Bench pin 4, thumbs-width grip)..."
              className="w-full h-10 px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onRemoveExercise(routineItem.id);
                onBack();
              }}
              className="h-9 px-3 rounded-xl text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove</span>
            </button>

            <button
              type="button"
              onClick={() => onAddSet(routineItem.id)}
              className="h-9 px-3.5 rounded-xl bg-[var(--accent-bg)] text-[var(--accent-fg)] text-xs font-semibold hover:opacity-90 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Set</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5 text-sm leading-relaxed">
          <div>
            <h3 className="font-display text-base font-semibold text-[var(--text-primary)] mb-2">
              01. Setup & Alignment
            </h3>
            <ol className="space-y-1.5 text-[var(--text-secondary)] list-decimal list-inside">
              {exercise.setupSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>

          <div>
            <h3 className="font-display text-base font-semibold text-[var(--text-primary)] mb-2">
              02. Execution & Path
            </h3>
            <ol className="space-y-1.5 text-[var(--text-secondary)] list-decimal list-inside">
              {exercise.executionSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>

          <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
            <div className="text-xs font-semibold text-[var(--text-primary)] mb-1">
              Breathing & Bracing
            </div>
            <p className="text-xs text-[var(--text-secondary)]">{exercise.breathingCue}</p>
          </div>

          <div>
            <h3 className="font-display text-base font-semibold text-[var(--text-primary)] mb-2">
              03. Faults to Avoid
            </h3>
            <ul className="space-y-1.5 text-xs text-[var(--text-secondary)] list-disc list-inside">
              {exercise.commonMistakes.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
