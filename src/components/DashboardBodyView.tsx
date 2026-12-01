import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  ArrowRight,
  Calculator,
  ChevronDown,
  ChevronRight,
  Droplets,
  Dumbbell,
  Flame,
  Layers,
} from 'lucide-react';
import {
  ContrastTheme,
  DailyWorkout,
  EquipmentMode,
  Exercise,
  HistoricalSession,
  MuscleGroup,
  WeightUnit,
} from '../types/fitness';
import { getTodayIsoDate } from '../data/seedData';
import {
  ALL_MUSCLE_GROUPS,
  computeMuscleReadiness,
  formatWeight,
  getScheduledDayPlan,
  ScheduledDayPlan,
} from '../utils/equipment';
import {
  BodyAnatomy2D,
  MUSCLE_SHADE_PALETTE,
  resolveSecondaryMuscleGroups,
} from './BodyAnatomy2D';
import { EcgPulseLine } from './EcgPulseLine';

interface DashboardBodyViewProps {
  theme: ContrastTheme;
  athleteName: string;
  equipmentMode: EquipmentMode;
  selectedPlateWeightKg: number;
  selectedDumbbellWeightKg: number;
  unit: WeightUnit;
  exercises: Exercise[];
  workout: DailyWorkout;
  history: HistoricalSession[];
  weeklyGoal: number;
  readinessScore?: number;
  muscleGrowth: Record<MuscleGroup, number>;
  onSelectMuscle: (muscle: MuscleGroup) => void;
  onStartWorkoutClick: () => void;
  onStartDayPlan: (plan: ScheduledDayPlan, isoDate: string) => void;
  onOpenLab: () => void;
  onOpenDiet: () => void;
}

export function DashboardBodyView({
  theme,
  athleteName,
  equipmentMode,
  selectedPlateWeightKg,
  selectedDumbbellWeightKg,
  unit,
  exercises,
  workout,
  history,
  weeklyGoal,
  readinessScore = 4,
  muscleGrowth,
  onSelectMuscle,
  onStartWorkoutClick,
  onStartDayPlan,
  onOpenLab,
  onOpenDiet,
}: DashboardBodyViewProps) {
  const [previewMuscle, setPreviewMuscle] = useState<MuscleGroup | null>(null);
  const [showMuscleTargets, setShowMuscleTargets] = useState(false);
  const [atlasMode, setAtlasMode] = useState<'atlas' | 'readiness'>('atlas');
  const todayIso = getTodayIsoDate();
  const todayPlan = getScheduledDayPlan(todayIso);

  const exerciseById = useMemo(
    () => new Map(exercises.map((e) => [e.id, e])),
    [exercises]
  );

  const modeFilteredExercises = useMemo(() => {
    return exercises.filter((ex) => {
      if (equipmentMode === 'plate') return ex.equipmentType === 'plate';
      if (equipmentMode === 'dumbbell_barbell') {
        return ex.equipmentType === 'dumbbell' || ex.equipmentType === 'barbell';
      }
      return true;
    });
  }, [exercises, equipmentMode]);

  const countsByMuscle = useMemo(() => {
    const map: Record<MuscleGroup, number> = {
      Chest: 0,
      Back: 0,
      Shoulders: 0,
      Biceps: 0,
      Triceps: 0,
      Forearms: 0,
      Core: 0,
      Glutes: 0,
      Quads: 0,
      Hamstrings: 0,
      Calves: 0,
    };

    for (const ex of modeFilteredExercises) {
      const seen = new Set<MuscleGroup>([
        ex.muscleGroup,
        ...resolveSecondaryMuscleGroups(ex.secondaryMuscles),
      ]);
      seen.forEach((mg) => {
        map[mg] = (map[mg] || 0) + 1;
      });
    }
    return map;
  }, [modeFilteredExercises]);

  const totalSets = workout.exercises.reduce((sum, item) => sum + item.sets.length, 0);
  const completedSets = workout.exercises.reduce(
    (sum, item) => sum + item.sets.filter((s) => s.completed).length,
    0
  );

  const { queuedMusclesCount, hitMusclesCount, hitMusclesSet, todaySetsByMuscle } = useMemo(() => {
    const queued = new Set<MuscleGroup>();
    const hit = new Set<MuscleGroup>();
    const setsMap: Record<string, number> = {};
    workout.exercises.forEach((item) => {
      const meta = exerciseById.get(item.exerciseId);
      if (!meta) return;
      queued.add(meta.muscleGroup);
      const done = item.sets.filter((s) => s.completed).length;
      if (done > 0) {
        hit.add(meta.muscleGroup);
        setsMap[meta.muscleGroup] = (setsMap[meta.muscleGroup] || 0) + done;
      }
    });
    return {
      queuedMusclesCount: queued.size,
      hitMusclesCount: hit.size,
      hitMusclesSet: hit,
      todaySetsByMuscle: setsMap,
    };
  }, [workout.exercises, exerciseById]);

  const readinessMap = useMemo(
    () => computeMuscleReadiness(history, todaySetsByMuscle),
    [history, todaySetsByMuscle]
  );

  const { weeklyCompleted, streakDays } = useMemo(() => {
    const dateSet = new Set(history.map((s) => s.date));
    if (completedSets > 0) dateSet.add(todayIso);

    const d = new Date(`${todayIso}T00:00:00`);
    const weekAgo = new Date(d);
    weekAgo.setDate(d.getDate() - 6);
    const weekAgoIso = weekAgo.toISOString().slice(0, 10);
    const weekly = Array.from(dateSet).filter((dt) => dt >= weekAgoIso).length;

    let streak = 0;
    for (let i = 0; i < 30; i++) {
      const check = new Date(d);
      check.setDate(d.getDate() - i);
      const iso = check.toISOString().slice(0, 10);
      if (dateSet.has(iso)) {
        streak += 1;
      } else if (i > 0) {
        break;
      }
    }
    return { weeklyCompleted: weekly, streakDays: Math.max(streak, completedSets > 0 ? 1 : history.length > 0 ? 1 : 0) };
  }, [history, completedSets, todayIso]);

  const equipmentSummary =
    equipmentMode === 'plate'
      ? `Plates Only · ${formatWeight(selectedPlateWeightKg, unit)}`
      : equipmentMode === 'dumbbell_barbell'
        ? `Dumbbells + Barbells · ${formatWeight(selectedDumbbellWeightKg, unit)}`
        : 'Full Equipment';

  return (
    <div className="w-full px-4 py-3 flex-1 flex flex-col gap-3">
      {/* Athlete Command Header */}
      <div className="flex items-end justify-between gap-3 px-0.5">
        <div className="min-w-0">
          <div className="text-[11px] font-mono-tabular text-[var(--text-muted)] truncate whitespace-nowrap">
            {equipmentSummary}
          </div>
          <h1 className="font-display text-[22px] leading-tight font-semibold tracking-tight text-[var(--text-primary)] truncate whitespace-nowrap">
            Ready, {athleteName}
          </h1>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={() => onStartDayPlan(todayPlan, todayIso)}
          className="h-9 px-3 rounded-xl iron-card-interactive inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Today · {todayPlan.shortLabel}</span>
          <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
        </motion.button>
      </div>

      {/* Momentum & Daily 11-Muscle Hero Card with Live CNS ECG Trace */}
      <motion.button
        type="button"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
        whileTap={{ scale: 0.985 }}
        onClick={() => onStartDayPlan(todayPlan, todayIso)}
        className="w-full p-3.5 rounded-2xl iron-card-interactive flex flex-col gap-2.5 text-left cursor-pointer"
      >
        <div className="flex items-center justify-between gap-3 w-full">
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-mono-tabular uppercase tracking-[0.12em] text-[var(--text-muted)] truncate whitespace-nowrap">
              Daily 11-Muscle Focus · {hitMusclesCount}/11 Hit
            </div>
            <div className="mt-0.5 font-display text-sm font-semibold text-[var(--text-primary)] truncate whitespace-nowrap">
              {todayPlan.focusTitle}
            </div>
            <div className="mt-0.5 text-[11px] font-mono-tabular text-[var(--text-secondary)] truncate whitespace-nowrap">
              {completedSets > 0
                ? `${completedSets}/${totalSets} sets done · ${queuedMusclesCount} muscles active`
                : `${queuedMusclesCount} muscles queued · ${totalSets} sets`}
            </div>
          </div>

          <span className="h-9 px-3.5 rounded-xl bg-[var(--accent-bg)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 shadow-sm">
            <span>{completedSets > 0 ? 'Resume' : 'Train'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </div>

        {/* 11-Segment Color-Matched Muscle Coverage Track */}
        <div className="grid grid-cols-11 gap-1 w-full" aria-hidden="true">
          {ALL_MUSCLE_GROUPS.map((mg) => {
            const hit = hitMusclesSet.has(mg);
            const shade = MUSCLE_SHADE_PALETTE[mg];
            return (
              <span
                key={mg}
                className="h-1 rounded-full transition-all duration-300"
                style={{
                  backgroundColor: hit ? shade.primary : 'var(--bg-surface-subtle)',
                  opacity: hit ? 1 : 0.65,
                }}
              />
            );
          })}
        </div>

        {/* Compact Telemetry Row with Live ECG Pulse: Streak · CNS ECG · Weekly Goal */}
        <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[10px] font-mono-tabular text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0">
            <Flame className="w-3 h-3 text-[#F59E0B] shrink-0" />
            <span>{streakDays}d</span>
          </span>

          <div className="inline-flex items-center gap-1.5 min-w-0 justify-center">
            <Activity className="w-3 h-3 text-[#10B981] shrink-0" />
            <span className="whitespace-nowrap">CNS {readinessScore}/5</span>
            <EcgPulseLine
              height={16}
              speedSec={readinessScore >= 4 ? 2.1 : 2.8}
              strokeColor={readinessScore >= 4 ? '#10B981' : '#F59E0B'}
              className="w-[74px] shrink-0"
            />
          </div>

          <span className="text-right whitespace-nowrap shrink-0">
            {weeklyCompleted}/{weeklyGoal} Wk
          </span>
        </div>
      </motion.button>

      {/* Atlas / Recovery Heat Mode Bar */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <span className="text-[10px] font-mono-tabular uppercase tracking-[0.12em] text-[var(--text-muted)]">
          Interactive Body Atlas
        </span>
        <div className="flex items-center gap-0.5 p-0.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <button
            type="button"
            onClick={() => setAtlasMode('atlas')}
            className={`h-6 px-2.5 rounded-md text-[10px] font-mono-tabular transition-colors cursor-pointer whitespace-nowrap ${
              atlasMode === 'atlas'
                ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Muscle Atlas
          </button>
          <button
            type="button"
            onClick={() => setAtlasMode('readiness')}
            className={`h-6 px-2.5 rounded-md text-[10px] font-mono-tabular transition-colors cursor-pointer whitespace-nowrap ${
              atlasMode === 'readiness'
                ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Recovery %
          </button>
        </div>
      </div>

      {/* Main Focal Anchor: Edge-to-Edge Labeled Colorful 2D Human Anatomy */}
      <div className="-mx-4 w-[calc(100%+2rem)]">
        <BodyAnatomy2D
          mode="growth"
          theme={theme}
          atlasMode={atlasMode}
          muscleGrowth={muscleGrowth}
          readinessByMuscle={readinessMap}
          activeMuscle={previewMuscle}
          onSelectMuscle={onSelectMuscle}
          frameless
        />
      </div>

      {/* Collapsible Color-Keyed Muscle Targets Option */}
      <section className="rounded-2xl iron-card overflow-hidden">
        <button
          type="button"
          onClick={() => setShowMuscleTargets((v) => !v)}
          aria-expanded={showMuscleTargets}
          className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-surface-elevated)] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span className="w-8 h-8 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-center shrink-0 text-[var(--text-primary)]">
              <Layers className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="font-display text-sm font-semibold text-[var(--text-primary)] truncate whitespace-nowrap">
                Muscle Targets
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate whitespace-nowrap">
                Chest, Back, Forearms & all 11 groups · {modeFilteredExercises.length} lifts
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[10px] font-mono-tabular text-[var(--text-secondary)] whitespace-nowrap">
              {showMuscleTargets ? 'Hide' : '11 Groups'}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[var(--text-muted)] transition-transform duration-200 ${
                showMuscleTargets ? 'rotate-180' : ''
              }`}
            />
          </div>
        </button>

        <AnimatePresence initial={false}>
          {showMuscleTargets && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[var(--border-hairline)] grid grid-cols-3 gap-1.5">
                {ALL_MUSCLE_GROUPS.map((mg) => {
                  const isHighlighted = previewMuscle === mg;
                  const count = countsByMuscle[mg] || 0;
                  const shade = MUSCLE_SHADE_PALETTE[mg];
                  return (
                    <motion.button
                      key={mg}
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onMouseEnter={() => setPreviewMuscle(mg)}
                      onMouseLeave={() => setPreviewMuscle((prev) => (prev === mg ? null : prev))}
                      onFocus={() => setPreviewMuscle(mg)}
                      onBlur={() => setPreviewMuscle((prev) => (prev === mg ? null : prev))}
                      onClick={() => onSelectMuscle(mg)}
                      className={`h-10 px-2.5 rounded-xl border flex items-center justify-between gap-1.5 transition-all cursor-pointer min-w-0 ${
                        isHighlighted
                          ? 'bg-[var(--bg-surface-elevated)] border-[var(--border-strong)] text-[var(--text-primary)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                      }`}
                      style={isHighlighted ? { borderColor: shade.primary } : undefined}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-1 h-4 rounded-full shrink-0"
                          style={{ backgroundColor: shade.primary }}
                        />
                        <span className="text-xs font-medium truncate whitespace-nowrap">{mg}</span>
                      </span>
                      <span className="text-[10px] font-mono-tabular text-[var(--text-muted)] shrink-0">
                        {count}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Ergonomic Portrait Thumb-Zone 3-Action Dock */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
        className="grid grid-cols-4 gap-2 pt-0.5 mt-auto pb-1"
      >
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={onStartWorkoutClick}
          className="col-span-2 h-12 px-3 rounded-xl bg-[var(--accent-bg)] text-[var(--accent-fg)] font-display text-xs font-semibold tracking-[0.1em] uppercase flex items-center justify-center gap-1.5 shadow-lg hover:opacity-94 transition-all duration-200 cursor-pointer whitespace-nowrap"
        >
          <Dumbbell className="w-4 h-4 shrink-0" />
          <span>Train Now</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={onOpenLab}
          className="h-12 px-2 rounded-xl iron-card-interactive text-[var(--text-primary)] font-display text-[11px] font-semibold tracking-[0.06em] uppercase flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <Calculator className="w-3.5 h-3.5 shrink-0" />
          <span>Lab</span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={onOpenDiet}
          className="h-12 px-2 rounded-xl iron-card-interactive text-[var(--text-primary)] font-display text-[11px] font-semibold tracking-[0.06em] uppercase flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <Droplets className="w-3.5 h-3.5 shrink-0" />
          <span>Diet</span>
        </motion.button>
      </motion.div>
    </div>
  );
}
