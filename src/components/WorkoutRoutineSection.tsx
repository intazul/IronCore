import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  RefreshCw,
  CheckCircle2,
  SlidersHorizontal,
  LayoutGrid,
  List,
  ChevronDown,
  ChevronRight,
  Timer,
  Check,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Play,
  Pause,
  Repeat,
  Star,
} from 'lucide-react';
import {
  DailyVolumePreset,
  DailyWorkout,
  Exercise,
  HistoricalSession,
  MuscleGroup,
  RoutineExerciseItem,
  UserSettings,
} from '../types/fitness';
import {
  ALL_MUSCLE_GROUPS,
  computeMuscleReadiness,
  formatWeight,
  getExerciseCategory,
  getExerciseTargetedArea,
  getSplitDays,
  isGoldenBestExercise,
  toDisplayWeight,
} from '../utils/equipment';
import { MUSCLE_SHADE_PALETTE } from './BodyAnatomy2D';
import { PlateLoadoutVisual } from './PlateLoadoutVisual';
import { ExerciseMedia } from './ExerciseMedia';
import { EcgPulseLine } from './EcgPulseLine';

interface WorkoutRoutineSectionProps {
  workout: DailyWorkout;
  exercises: Exercise[];
  history: HistoricalSession[];
  settings: UserSettings;
  activeMuscleFilter: 'All' | MuscleGroup;
  repBonusByExercise: Record<string, number>;
  onChangeOneTimePlateWeight: (weightKg: number) => void;
  onChangeTargetMuscle: (muscle: 'All' | MuscleGroup) => void;
  onSelectSplitDay: (dayIndex: number) => void;
  onRegenerateRoutine: () => void;
  onOptimizePlateOrder: () => void;
  onMoveExercise: (routineItemId: string, direction: -1 | 1) => void;
  onSwapExercise: (routineItemId: string) => void;
  onUpdateVolumePreset: (preset: DailyVolumePreset) => void;
  onUpdateRestPreset: (seconds: 45 | 60 | 90 | 120) => void;
  onQuickTickNextSet: (routineItemId: string) => void;
  onSelectExerciseItem: (item: RoutineExerciseItem) => void;
  onBrowseMuscle: (muscle: MuscleGroup) => void;
  onOpenEquipmentSettings: () => void;
  onCompleteSession: () => void;
  sessionJustSaved: boolean;
  restSecondsLeft: number;
  onStartRestTimer: (seconds: number) => void;
}

const PLATE_WEIGHT_OPTIONS_KG = [2.5, 5, 10, 15, 20, 25];
const VOLUME_PRESETS: { id: DailyVolumePreset; label: string; setsHint: string }[] = [
  { id: 'express', label: 'Express', setsHint: '2 sets' },
  { id: 'balanced', label: 'Balanced', setsHint: '3 sets' },
  { id: 'volume', label: 'Volume', setsHint: '4 sets' },
];
const REST_PRESETS: (45 | 60 | 90 | 120)[] = [45, 60, 90, 120];

export function WorkoutRoutineSection({
  workout,
  exercises,
  history,
  settings,
  activeMuscleFilter,
  repBonusByExercise,
  onChangeOneTimePlateWeight,
  onChangeTargetMuscle,
  onSelectSplitDay,
  onRegenerateRoutine,
  onOptimizePlateOrder,
  onMoveExercise,
  onSwapExercise,
  onUpdateVolumePreset,
  onUpdateRestPreset,
  onQuickTickNextSet,
  onSelectExerciseItem,
  onBrowseMuscle,
  onOpenEquipmentSettings,
  onCompleteSession,
  sessionJustSaved,
  restSecondsLeft,
  onStartRestTimer,
}: WorkoutRoutineSectionProps) {
  const [viewMode, setViewMode] = useState<'cards' | 'list'>('cards');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [stopwatchRunning, setStopwatchRunning] = useState(false);
  const [showMuscleDrawer, setShowMuscleDrawer] = useState(false);
  const [showTodaySettings, setShowTodaySettings] = useState(false);

  const exerciseMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const splitDays = getSplitDays(settings.splitType);
  const defaultRest = settings.defaultRestSeconds || 90;
  const activeVolumePreset: DailyVolumePreset = settings.dailyVolumePreset || 'balanced';
  const isGoldDark = settings.theme === 'obsidian';

  const totalSets = workout.exercises.reduce((sum, item) => sum + item.sets.length, 0);
  const completedSets = workout.exercises.reduce(
    (sum, item) => sum + item.sets.filter((s) => s.completed).length,
    0
  );
  const pct = totalSets > 0 ? Math.round((completedSets / totalSets) * 100) : 0;

  const { hitMusclesCount, queuedMusclesCount } = useMemo(() => {
    const queued = new Set<MuscleGroup>();
    const hit = new Set<MuscleGroup>();
    workout.exercises.forEach((item) => {
      const ex = exerciseMap.get(item.exerciseId);
      if (!ex) return;
      queued.add(ex.muscleGroup);
      if (item.sets.some((s) => s.completed)) {
        hit.add(ex.muscleGroup);
      }
    });
    return { hitMusclesCount: hit.size, queuedMusclesCount: queued.size };
  }, [workout.exercises, exerciseMap]);

  useEffect(() => {
    if (completedSets > 0 && elapsedSeconds === 0) {
      setStopwatchRunning(true);
    }
  }, [completedSets, elapsedSeconds]);

  useEffect(() => {
    if (!stopwatchRunning) return;
    const id = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [stopwatchRunning]);

  const liveTonnageKg = useMemo(() => {
    return workout.exercises.reduce((acc, item) => {
      return (
        acc +
        item.sets
          .filter((s) => s.completed)
          .reduce((sAcc, s) => sAcc + (s.weightKg > 0 ? s.weightKg : 0) * s.reps, 0)
      );
    }, 0);
  }, [workout]);

  const estBurnKcal = Math.round(completedSets * 14 + (elapsedSeconds / 60) * 5.2);

  const todaySetsByMuscle = useMemo(() => {
    const map: Record<string, number> = {};
    workout.exercises.forEach((item) => {
      const ex = exerciseMap.get(item.exerciseId);
      if (!ex) return;
      const done = item.sets.filter((s) => s.completed).length;
      if (done > 0) map[ex.muscleGroup] = (map[ex.muscleGroup] || 0) + done;
    });
    return map;
  }, [workout, exerciseMap]);

  const readinessMap = useMemo(
    () => computeMuscleReadiness(history, todaySetsByMuscle),
    [history, todaySetsByMuscle]
  );

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <section className="w-full space-y-4 pb-10">
      {/* Header & Collapsible Training Settings for Today */}
      <div className="rounded-2xl iron-card p-4 space-y-3">
        {/* Compact Today Session Summary Row + Live Workout ECG Trace */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <div className="text-[11px] font-mono-tabular text-[var(--text-muted)] truncate whitespace-nowrap">
                {completedSets}/{totalSets} sets · {hitMusclesCount}/{queuedMusclesCount || 11} muscles ·{' '}
                {formatTimer(elapsedSeconds)}
              </div>
              <EcgPulseLine
                height={14}
                speedSec={stopwatchRunning ? 1.6 : 2.5}
                strokeColor={stopwatchRunning ? '#06B6D4' : '#10B981'}
                className="w-[54px] shrink-0"
              />
            </div>
            <h1 className="mt-0.5 font-display text-lg font-semibold tracking-tight text-[var(--text-primary)] truncate whitespace-nowrap">
              {workout.focusTitle}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onStartRestTimer(restSecondsLeft > 0 ? 0 : defaultRest)}
              className={`h-9 px-2.5 rounded-xl border text-[11px] font-mono-tabular font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                restSecondsLeft > 0
                  ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Timer className="w-3.5 h-3.5" />
              <span>
                {restSecondsLeft > 0
                  ? `${Math.floor(restSecondsLeft / 60)}:${String(restSecondsLeft % 60).padStart(2, '0')}`
                  : `${defaultRest}s`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowTodaySettings((v) => !v)}
              aria-expanded={showTodaySettings}
              className={`h-9 px-2.5 rounded-xl border text-[11px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                showTodaySettings
                  ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Training Settings</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  showTodaySettings ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>
        </div>

        {/* Clean Session Progress Bar */}
        <div className="h-1.5 w-full rounded-full bg-[var(--bg-surface-subtle)] overflow-hidden">
          <motion.div
            className="h-full bg-[var(--text-primary)]"
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
          />
        </div>

        {/* Collapsible Training Settings for Today */}
        <AnimatePresence initial={false}>
          {showTodaySettings && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="pt-3 border-t border-[var(--border-hairline)] space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={onOpenEquipmentSettings}
                    className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer min-w-0"
                  >
                    <SlidersHorizontal className="w-3 h-3 shrink-0" />
                    <span className="truncate whitespace-nowrap">
                      {settings.equipmentMode === 'plate'
                        ? `Plates Only · ${formatWeight(settings.selectedPlateWeightKg, settings.unit)} · All Settings`
                        : settings.equipmentMode === 'dumbbell_barbell'
                          ? `Dumbbells + Barbells · All Settings`
                          : `All Equipment · All Settings`}
                    </span>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-hairline)]">
                      <button
                        type="button"
                        onClick={() => setViewMode('cards')}
                        aria-label="Big cards view"
                        className={`h-7 px-2 rounded-md flex items-center gap-1 text-[10px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                          viewMode === 'cards'
                            ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        <LayoutGrid className="w-3 h-3" />
                        <span>Cards</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('list')}
                        aria-label="List view"
                        className={`h-7 px-2 rounded-md flex items-center gap-1 text-[10px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                          viewMode === 'list'
                            ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        <List className="w-3 h-3" />
                        <span>List</span>
                      </button>
                    </div>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      onClick={onRegenerateRoutine}
                      aria-label="Refresh routine"
                      className="h-8 w-8 rounded-lg border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </motion.button>
                  </div>
                </div>

                {/* Daily Volume & Rest Presets */}
                <div className="grid grid-cols-1 gap-2.5">
                  <div className="space-y-1">
                    <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                      Daily Set Volume
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {VOLUME_PRESETS.map((vp) => (
                        <button
                          key={vp.id}
                          type="button"
                          onClick={() => onUpdateVolumePreset(vp.id)}
                          className={`h-9 px-2 rounded-lg border text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                            activeVolumePreset === vp.id
                              ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {vp.label} · {vp.setsHint}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                      Rest Timer Preset
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {REST_PRESETS.map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => onUpdateRestPreset(sec)}
                          className={`h-8 rounded-lg border font-mono-tabular text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                            defaultRest === sec
                              ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {settings.equipmentMode === 'all' && activeMuscleFilter === 'All' && (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-hairline)]">
                      {splitDays.map((day, idx) => (
                        <button
                          key={day.title}
                          type="button"
                          onClick={() => onSelectSplitDay(idx)}
                          className={`h-7 px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                            workout.splitDayIndex === idx
                              ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          Day {idx + 1}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={onOptimizePlateOrder}
                      className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <ArrowUpDown className="w-3 h-3" />
                      <span>Optimize</span>
                    </button>
                  </div>
                )}

                {/* One-Time Plate Weight Selector ONLY when in Plates Only mode */}
                {settings.equipmentMode === 'plate' && (
                  <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-medium text-[var(--text-primary)] whitespace-nowrap">
                        Plate Weight (Today)
                      </span>
                      <span className="font-mono-tabular text-[var(--text-muted)] whitespace-nowrap">
                        Applied to plate lifts
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {PLATE_WEIGHT_OPTIONS_KG.map((wKg) => {
                        const active = Math.abs(settings.selectedPlateWeightKg - wKg) < 0.2;
                        return (
                          <button
                            key={wKg}
                            type="button"
                            onClick={() => onChangeOneTimePlateWeight(wKg)}
                            className={`h-8 rounded-lg border font-mono-tabular text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                              active
                                ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {formatWeight(wKg, settings.unit)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Target Muscle Filter Grid */}
                <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-[var(--text-secondary)]">Target Muscle</span>
                    <span className="font-mono-tabular text-[var(--text-muted)]">
                      {workout.exercises.length} lifts
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['All', ...ALL_MUSCLE_GROUPS] as ('All' | MuscleGroup)[]).map((mg) => (
                      <button
                        key={mg}
                        type="button"
                        onClick={() => onChangeTargetMuscle(mg)}
                        className={`h-8 px-2 rounded-lg border text-[11px] font-medium truncate whitespace-nowrap transition-colors cursor-pointer ${
                          activeMuscleFilter === mg
                            ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {mg === 'All' ? 'All 11' : mg}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Session Telemetry */}
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--border-hairline)]">
                  <button
                    type="button"
                    onClick={() => setStopwatchRunning((r) => !r)}
                    className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-left cursor-pointer min-w-0"
                  >
                    <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                      <span className="truncate whitespace-nowrap">Time</span>
                      {stopwatchRunning ? (
                        <Pause className="w-3 h-3 shrink-0 text-[var(--text-primary)]" />
                      ) : (
                        <Play className="w-3 h-3 shrink-0" />
                      )}
                    </div>
                    <div className="mt-0.5 font-mono-tabular text-sm font-semibold text-[var(--text-primary)] truncate whitespace-nowrap">
                      {formatTimer(elapsedSeconds)}
                    </div>
                  </button>

                  <div className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] min-w-0">
                    <div className="text-[10px] text-[var(--text-muted)] truncate whitespace-nowrap">
                      Tonnage
                    </div>
                    <div className="mt-0.5 font-mono-tabular text-sm font-semibold text-[var(--text-primary)] truncate whitespace-nowrap">
                      {Math.round(toDisplayWeight(liveTonnageKg, settings.unit)).toLocaleString()}{' '}
                      {settings.unit}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] min-w-0">
                    <div className="text-[10px] text-[var(--text-muted)] truncate whitespace-nowrap">
                      Burn
                    </div>
                    <div className="mt-0.5 font-mono-tabular text-sm font-semibold text-[var(--text-primary)] truncate whitespace-nowrap">
                      {estBurnKcal} kcal
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Big Android Portrait Cards OR Clean Full-Width List */}
      {viewMode === 'cards' ? (
        <div className="grid grid-cols-1 gap-4">
          {workout.exercises.map((item, idx) => {
            const ex = exerciseMap.get(item.exerciseId);
            if (!ex) return null;

            const doneCount = item.sets.filter((s) => s.completed).length;
            const totalCount = item.sets.length;
            const isComplete = totalCount > 0 && doneCount === totalCount;
            const isGold = isGoldenBestExercise(ex, settings.equipmentMode);
            const category = getExerciseCategory(ex);
            const loadKg = item.prescribedWeightKg;
            const weightStr =
              ex.equipmentType === 'bodyweight' || loadKg <= 0
                ? 'BW'
                : formatWeight(loadKg, settings.unit);
            const readiness = readinessMap[ex.muscleGroup] ?? 95;
            const setPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
            const dailyBonus = repBonusByExercise[ex.id] || 0;
            const targetRepsVal = item.sets[0]?.reps || parseInt(item.targetReps, 10) || 10;

            return (
              <motion.div
                key={item.id}
                layout="position"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.28,
                  delay: Math.min(idx * 0.035, 0.22),
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={`rounded-2xl border overflow-hidden flex flex-col transition-all duration-200 shadow-[var(--card-shadow)] ${
                  isComplete
                    ? 'border-[var(--text-primary)] bg-[var(--bg-surface-elevated)]'
                    : isGold
                      ? isGoldDark
                        ? 'border-[#D4AF37] bg-[#141004]'
                        : 'border-[#B8860B] bg-[#FFFDF2]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                }`}
              >
                {/* Wide Studio Header */}
                <button
                  type="button"
                  onClick={() => onSelectExerciseItem(item)}
                  className="w-full overflow-hidden cursor-pointer group text-left flex flex-col"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-white">
                    <ExerciseMedia exercise={ex} variant="card" />

                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                      {item.supersetGroup && (
                        <span className="h-6 px-2 rounded-md bg-black/80 text-white font-mono-tabular text-[10px] font-semibold inline-flex items-center whitespace-nowrap">
                          SS-{item.supersetGroup}
                        </span>
                      )}
                      <span className="h-6 px-2 rounded-md bg-black/75 text-white font-mono-tabular text-[10px] inline-flex items-center whitespace-nowrap">
                        {readiness}% Ready
                      </span>
                    </div>

                    <span
                      className={`absolute top-2.5 right-2.5 h-6 px-2 rounded-md font-mono-tabular text-[10px] font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
                        isComplete
                          ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] border border-[var(--border-strong)]'
                          : 'bg-black/80 text-white'
                      }`}
                    >
                      {isComplete && <Check className="w-3 h-3 stroke-[2.5]" />}
                      {doneCount}/{totalCount} Sets
                    </span>
                  </div>

                  <div className="px-4 sm:px-5 pt-3.5 min-w-0">
                    {isGold && (
                      <div
                        className={`inline-flex items-center gap-1 text-[10px] font-mono-tabular font-semibold uppercase mb-0.5 ${
                          isGoldDark ? 'text-[#F5C542]' : 'text-[#9A7209]'
                        }`}
                      >
                        <Star className="w-3 h-3 fill-current" />
                        <span>Golden Best · {ex.muscleGroup}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] truncate whitespace-nowrap">
                      <span
                        className="w-1 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: MUSCLE_SHADE_PALETTE[ex.muscleGroup].primary }}
                      />
                      <span className="truncate">
                        {ex.muscleGroup} · {category} · {getExerciseTargetedArea(ex)}
                      </span>
                    </div>
                    <h2 className="mt-0.5 font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)] truncate whitespace-nowrap">
                      {ex.name}
                    </h2>
                  </div>
                </button>

                {/* Big Card Details Body */}
                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <PlateLoadoutVisual
                        weightKg={loadKg}
                        equipmentType={ex.equipmentType}
                        equipment={settings.equipment}
                        unit={settings.unit}
                      />
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0">
                      {weightStr} · {targetRepsVal} reps
                      {dailyBonus > 0 ? ` (+${dailyBonus})` : ''}
                    </span>
                  </div>

                  <div className="h-1 w-full rounded-full bg-[var(--bg-surface-subtle)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--text-primary)] transition-all duration-300"
                      style={{ width: `${setPct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onMoveExercise(item.id, -1)}
                        aria-label={`Move ${ex.name} up`}
                        className="h-8 w-8 rounded-lg border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === workout.exercises.length - 1}
                        onClick={() => onMoveExercise(item.id, 1)}
                        aria-label={`Move ${ex.name} down`}
                        className="h-8 w-8 rounded-lg border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSwapExercise(item.id)}
                        title={`Swap ${ex.muscleGroup} variation`}
                        className="h-8 px-2 rounded-lg border border-[var(--border-hairline)] inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer whitespace-nowrap"
                      >
                        <Repeat className="w-3 h-3" />
                        <span>Swap</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        disabled={isComplete}
                        onClick={() => onQuickTickNextSet(item.id)}
                        className={`h-9 px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                          isComplete
                            ? 'border-[var(--text-primary)] bg-[var(--accent-bg)] text-[var(--accent-fg)] cursor-default'
                            : 'border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{isComplete ? 'Done' : 'Tick'}</span>
                      </motion.button>

                      <button
                        type="button"
                        onClick={() => onSelectExerciseItem(item)}
                        className="h-9 px-3 rounded-xl bg-[var(--accent-bg)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center gap-1 hover:opacity-90 whitespace-nowrap cursor-pointer"
                      >
                        <span>Log</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] divide-y divide-[var(--border-hairline)] overflow-hidden">
          {workout.exercises.map((item) => {
            const ex = exerciseMap.get(item.exerciseId);
            if (!ex) return null;

            const doneCount = item.sets.filter((s) => s.completed).length;
            const totalCount = item.sets.length;
            const isComplete = totalCount > 0 && doneCount === totalCount;
            const isGold = isGoldenBestExercise(ex, settings.equipmentMode);
            const category = getExerciseCategory(ex);
            const weightStr =
              ex.equipmentType === 'bodyweight' || item.prescribedWeightKg <= 0
                ? 'BW'
                : formatWeight(item.prescribedWeightKg, settings.unit);
            const targetRepsVal = item.sets[0]?.reps || parseInt(item.targetReps, 10) || 10;

            return (
              <div
                key={item.id}
                className={`px-4 py-3.5 flex items-center justify-between gap-2.5 transition-colors ${
                  isGold
                    ? isGoldDark
                      ? 'bg-[#161205] hover:bg-[#1E1807]'
                      : 'bg-[#FFFDF2] hover:bg-[#FCF6DA]'
                    : 'hover:bg-[var(--bg-surface-elevated)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectExerciseItem(item)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div
                    className={`w-14 h-11 rounded-xl overflow-hidden border shrink-0 bg-white ${
                      isGold ? 'border-[#D4AF37]' : 'border-[var(--border-hairline)]'
                    }`}
                  >
                    <ExerciseMedia exercise={ex} variant="thumb" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 min-w-0">
                      {isGold && <Star className="w-3 h-3 text-[#D4AF37] fill-current shrink-0" />}
                      <div className="font-display text-sm font-semibold text-[var(--text-primary)] truncate whitespace-nowrap">
                        {item.supersetGroup ? `[SS-${item.supersetGroup}] ` : ''}
                        {ex.name}
                      </div>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-muted)] truncate whitespace-nowrap">
                      {ex.muscleGroup} · {category} · {weightStr} · {targetRepsVal} reps
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSwapExercise(item.id)}
                    aria-label={`Swap ${ex.name}`}
                    className="w-8 h-8 rounded-lg border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <Repeat className="w-3.5 h-3.5" />
                  </button>

                  <span className="font-mono-tabular text-[11px] text-[var(--text-secondary)] whitespace-nowrap min-w-[26px] text-center">
                    {doneCount}/{totalCount}
                  </span>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={() =>
                      isComplete ? onSelectExerciseItem(item) : onQuickTickNextSet(item.id)
                    }
                    aria-label={isComplete ? 'Completed' : 'Tick next set'}
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                      isComplete
                        ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)]'
                        : 'border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]'
                    }`}
                  >
                    <Check className="w-4 h-4 stroke-[2.5]" />
                  </motion.button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick-Add by Muscle Drawer + Bottom Action Strip */}
      <AnimatePresence initial={false}>
        {showMuscleDrawer && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="rounded-2xl iron-card p-3.5 space-y-2">
              <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                Browse exercises by muscle group:
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {ALL_MUSCLE_GROUPS.map((mg) => (
                  <button
                    key={mg}
                    type="button"
                    onClick={() => {
                      setShowMuscleDrawer(false);
                      onBrowseMuscle(mg);
                    }}
                    className="h-8 px-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] flex items-center gap-1.5 truncate whitespace-nowrap cursor-pointer"
                  >
                    <span
                      className="w-1 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: MUSCLE_SHADE_PALETTE[mg].primary }}
                    />
                    <span className="truncate">{mg}</span>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={() => setShowMuscleDrawer((v) => !v)}
          className="h-10 px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>{showMuscleDrawer ? 'Close' : 'Browse Muscles'}</span>
        </button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          disabled={completedSets === 0}
          onClick={onCompleteSession}
          className={`h-10 px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
            completedSets === 0
              ? 'border border-[var(--border-hairline)] text-[var(--text-muted)] opacity-50 cursor-not-allowed'
              : 'bg-[var(--accent-bg)] text-[var(--accent-fg)] hover:opacity-90'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{sessionJustSaved ? 'Saved' : 'Save Session'}</span>
        </motion.button>
      </div>

      {/* Live Session Completion Summary Card */}
      <AnimatePresence>
        {sessionJustSaved && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-2xl iron-card p-4 border-[var(--border-strong)] space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#10B981]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Session Logged to Calendar & Analytics</span>
              </div>
              <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                {hitMusclesCount}/11 muscles
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 font-mono-tabular text-xs">
              <div className="p-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                <div className="text-[10px] text-[var(--text-muted)]">Sets Done</div>
                <div className="font-semibold text-[var(--text-primary)]">{completedSets}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                <div className="text-[10px] text-[var(--text-muted)]">Volume</div>
                <div className="font-semibold text-[var(--text-primary)]">
                  {Math.round(toDisplayWeight(liveTonnageKg, settings.unit)).toLocaleString()}{' '}
                  {settings.unit}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                <div className="text-[10px] text-[var(--text-muted)]">Est. Burn</div>
                <div className="font-semibold text-[var(--text-primary)]">{estBurnKcal} kcal</div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
