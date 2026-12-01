import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Droplets,
  Dumbbell,
  Flame,
  NotebookPen,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import {
  DailyNutritionLog,
  DailyWorkout,
  EquipmentMode,
  Exercise,
  HistoricalSession,
  MuscleGroup,
  NutritionTargets,
  WeightUnit,
} from '../types/fitness';
import {
  ALL_MUSCLE_GROUPS,
  calculateE1RM,
  formatWeight,
  fromDisplayWeight,
  getExerciseCategory,
  getScheduledDayPlan,
  getWeekdayIndex,
  isGoldenBestExercise,
  ScheduledDayPlan,
  toDisplayWeight,
} from '../utils/equipment';
import { getTodayIsoDate } from '../data/seedData';
import { MUSCLE_SHADE_PALETTE } from './BodyAnatomy2D';

export interface CalendarQuickLogPayload {
  exerciseId: string;
  weightKg: number;
  reps: number;
  sets: number;
  durationMinutes?: number;
  note?: string;
}

interface WorkoutCalendarPanelProps {
  history: HistoricalSession[];
  exercises: Exercise[];
  equipmentMode: EquipmentMode;
  unit: WeightUnit;
  workout: DailyWorkout;
  nutritionLog: DailyNutritionLog;
  nutritionTargets: NutritionTargets;
  onStartDayPlan: (plan: ScheduledDayPlan, isoDate: string) => void;
  onInspectMuscle: (muscle: MuscleGroup) => void;
  onLogExercise: (isoDate: string, payload: CalendarQuickLogPayload) => void;
  onDeleteLoggedExercise: (isoDate: string, exerciseId: string) => void;
  onSaveDayNote: (isoDate: string, note: string) => void;
  onCommitTodaySession: () => void;
}

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatIso(year: number, monthIdx: number, day: number): string {
  const m = String(monthIdx + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export function WorkoutCalendarPanel({
  history,
  exercises,
  equipmentMode,
  unit,
  workout,
  nutritionLog,
  nutritionTargets,
  onStartDayPlan,
  onInspectMuscle,
  onLogExercise,
  onDeleteLoggedExercise,
  onSaveDayNote,
  onCommitTodaySession,
}: WorkoutCalendarPanelProps) {
  const todayIso = getTodayIsoDate();
  const todayDate = useMemo(() => new Date(`${todayIso}T00:00:00`), [todayIso]);

  const [viewYear, setViewYear] = useState(todayDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(todayDate.getMonth());
  const [selectedIso, setSelectedIso] = useState<string>(todayIso);

  // Quick Logger state
  const [showQuickLogger, setShowQuickLogger] = useState(false);
  const [loggerMuscle, setLoggerMuscle] = useState<'All' | MuscleGroup>('All');
  const [loggerExerciseId, setLoggerExerciseId] = useState<string>(exercises[0]?.id || '');
  const [loggerWeightDisplay, setLoggerWeightDisplay] = useState<string>('40');
  const [loggerReps, setLoggerReps] = useState<string>('10');
  const [loggerSets, setLoggerSets] = useState<string>('3');
  const [loggerDuration, setLoggerDuration] = useState<string>('12');
  const [loggerNote, setLoggerNote] = useState<string>('');

  // Day Note editor
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');

  // Collapsible planned section
  const [showPlannedRoutine, setShowPlannedRoutine] = useState(false);

  const exerciseById = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);

  const historyByDate = useMemo(() => {
    const map = new Map<string, HistoricalSession>();
    history.forEach((s) => map.set(s.date, s));
    return map;
  }, [history]);

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
  const monthSessions = useMemo(
    () => history.filter((s) => s.date.startsWith(monthPrefix)),
    [history, monthPrefix]
  );

  const monthVolumeDisplay = useMemo(
    () =>
      Math.round(
        toDisplayWeight(
          monthSessions.reduce((sum, s) => sum + s.totalVolumeKg, 0),
          unit
        )
      ),
    [monthSessions, unit]
  );

  const maxMonthVol = useMemo(
    () => Math.max(1, ...monthSessions.map((s) => s.totalVolumeKg)),
    [monthSessions]
  );

  const monthLabel = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [viewYear, viewMonth]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: ({ day: number; iso: string; plan: ScheduledDayPlan } | null)[] = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = formatIso(viewYear, viewMonth, d);
      cells.push({
        day: d,
        iso,
        plan: getScheduledDayPlan(iso),
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const selectedPlan = useMemo(() => getScheduledDayPlan(selectedIso), [selectedIso]);
  const selectedSession = historyByDate.get(selectedIso);

  // Live in-progress workout sets for today (if matching selected date)
  const liveWorkoutSummary = useMemo(() => {
    if (workout.date !== selectedIso) return null;
    const completedItems = workout.exercises
      .map((item) => {
        const meta = exerciseById.get(item.exerciseId);
        const doneSets = item.sets.filter((s) => s.completed);
        if (!meta || doneSets.length === 0) return null;
        let vol = 0;
        let topWeight = 0;
        let topReps = 0;
        let bestE1rm = 0;
        doneSets.forEach((s) => {
          const effW = s.weightKg > 0 ? s.weightKg : 1;
          vol += effW * s.reps;
          const e1rm = calculateE1RM(s.weightKg, s.reps);
          if (e1rm >= bestE1rm) {
            bestE1rm = e1rm;
            topWeight = s.weightKg;
            topReps = s.reps;
          }
        });
        return {
          exerciseId: meta.id,
          exerciseName: meta.name,
          muscleGroup: meta.muscleGroup,
          setsDone: doneSets.length,
          totalSets: item.sets.length,
          topWeightKg: topWeight,
          topReps,
          estimated1RMKg: bestE1rm,
          volumeKg: Math.round(vol),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const totalSetsDone = completedItems.reduce((s, x) => s + x.setsDone, 0);
    const totalVolKg = completedItems.reduce((s, x) => s + x.volumeKg, 0);
    return {
      completedItems,
      totalSetsDone,
      totalVolKg,
    };
  }, [workout, selectedIso, exerciseById]);

  // Filtered exercises for Quick Logger
  const loggerExerciseOptions = useMemo(() => {
    const filtered = exercises.filter((ex) => {
      if (loggerMuscle !== 'All' && ex.muscleGroup !== loggerMuscle) return false;
      if (equipmentMode === 'plate') return ex.equipmentType === 'plate';
      if (equipmentMode === 'dumbbell_barbell') {
        return ex.equipmentType === 'dumbbell' || ex.equipmentType === 'barbell';
      }
      return true;
    });
    const list = filtered.length > 0 ? filtered : exercises;
    return [...list].sort((a, b) => {
      const aGold = isGoldenBestExercise(a, equipmentMode) ? 0 : 1;
      const bGold = isGoldenBestExercise(b, equipmentMode) ? 0 : 1;
      if (aGold !== bGold) return aGold - bGold;
      return a.name.localeCompare(b.name);
    });
  }, [exercises, loggerMuscle, equipmentMode]);

  useEffect(() => {
    if (loggerExerciseOptions.length === 0) return;
    const stillValid = loggerExerciseOptions.some((e) => e.id === loggerExerciseId);
    const activeEx = stillValid
      ? loggerExerciseOptions.find((e) => e.id === loggerExerciseId)!
      : loggerExerciseOptions[0];
    if (!stillValid) {
      setLoggerExerciseId(activeEx.id);
    }
  }, [loggerExerciseOptions, loggerExerciseId]);

  const handleSelectLoggerExercise = (exId: string) => {
    setLoggerExerciseId(exId);
    const ex = exerciseById.get(exId);
    if (!ex) return;
    setLoggerWeightDisplay(String(toDisplayWeight(ex.defaultTargetWeightKg, unit)));
    const parsedReps = parseInt(ex.defaultReps, 10);
    setLoggerReps(String(!Number.isNaN(parsedReps) && parsedReps > 0 ? parsedReps : 10));
    setLoggerSets(String(ex.defaultSets || 3));
  };

  useEffect(() => {
    setEditingNote(false);
    setNoteDraft(selectedSession?.notes || '');
  }, [selectedIso, selectedSession?.notes]);

  const dailyRotatedExercises = useMemo(() => {
    const dayOffset = getWeekdayIndex(selectedIso);
    const pool = exercises.filter((ex) => {
      if (equipmentMode === 'plate') return ex.equipmentType === 'plate';
      if (equipmentMode === 'dumbbell_barbell') {
        return ex.equipmentType === 'dumbbell' || ex.equipmentType === 'barbell';
      }
      return true;
    });

    const picked: Exercise[] = [];
    for (const mg of ALL_MUSCLE_GROUPS) {
      const candidates = pool
        .filter((ex) => ex.muscleGroup === mg)
        .sort((a, b) => {
          const aBest = isGoldenBestExercise(a, equipmentMode) ? 0 : 1;
          const bBest = isGoldenBestExercise(b, equipmentMode) ? 0 : 1;
          return aBest - bBest;
        });
      if (candidates.length > 0) {
        picked.push(candidates[dayOffset % candidates.length]);
      }
    }
    return picked;
  }, [exercises, selectedIso, equipmentMode]);

  const selectedDateTitle = useMemo(() => {
    const dt = new Date(`${selectedIso}T00:00:00`);
    return dt.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });
  }, [selectedIso]);

  const selectedMusclesTrained = useMemo(() => {
    if (!selectedSession) return [];
    const seen = new Set<MuscleGroup>();
    selectedSession.exercises.forEach((ex) => seen.add(ex.muscleGroup));
    return Array.from(seen);
  }, [selectedSession]);

  const nutritionTotalsToday = useMemo(() => {
    const calories = nutritionLog.meals.reduce((s, m) => s + m.calories, 0);
    const protein = nutritionLog.meals.reduce((s, m) => s + m.protein, 0);
    return { calories, protein };
  }, [nutritionLog.meals]);

  const previewWeightKg = Math.max(
    0,
    fromDisplayWeight(parseFloat(loggerWeightDisplay) || 0, unit)
  );
  const previewReps = Math.max(1, parseInt(loggerReps, 10) || 1);
  const previewSets = Math.max(1, parseInt(loggerSets, 10) || 1);
  const previewE1rmKg = calculateE1RM(previewWeightKg, previewReps);
  const previewVolKg = Math.round((previewWeightKg > 0 ? previewWeightKg : 1) * previewReps * previewSets);

  const handleSubmitQuickLog = () => {
    if (!loggerExerciseId) return;
    onLogExercise(selectedIso, {
      exerciseId: loggerExerciseId,
      weightKg: previewWeightKg,
      reps: previewReps,
      sets: previewSets,
      durationMinutes: Math.max(3, parseInt(loggerDuration, 10) || previewSets * 3),
      note: loggerNote.trim() || undefined,
    });
    setLoggerNote('');
    setShowQuickLogger(false);
  };

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  return (
    <div className="space-y-4">
      {/* Calendar Month Grid Card */}
      <div className="rounded-2xl iron-card p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-display text-sm sm:text-base font-semibold text-[var(--text-primary)] truncate whitespace-nowrap">
              {monthLabel}
            </div>
            <div className="text-[11px] font-mono-tabular text-[var(--text-muted)] truncate whitespace-nowrap">
              {monthSessions.length} logged · {monthVolumeDisplay.toLocaleString()} {unit}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="w-8 h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setViewYear(todayDate.getFullYear());
                setViewMonth(todayDate.getMonth());
                setSelectedIso(todayIso);
              }}
              className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] font-mono-tabular text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer whitespace-nowrap"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="w-8 h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 7-Column Calendar Grid */}
        <div>
          <div className="grid grid-cols-7 gap-1 mb-1">
            {WEEKDAY_HEADERS.map((wd) => (
              <div
                key={wd}
                className="text-center font-mono-tabular text-[10px] uppercase tracking-wider text-[var(--text-muted)] py-1"
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="h-14 rounded-xl" />;
              }

              const isToday = cell.iso === todayIso;
              const isSelected = cell.iso === selectedIso;
              const session = historyByDate.get(cell.iso);
              const hasLiveToday =
                isToday && workout.date === todayIso && workout.exercises.some((e) => e.sets.some((s) => s.completed));
              const intensityRatio = session
                ? Math.max(0.28, Math.min(1, session.totalVolumeKg / maxMonthVol))
                : 0;
              const distinctMuscles = session
                ? Array.from(new Set(session.exercises.map((e) => e.muscleGroup))).slice(0, 3)
                : [];

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedIso(cell.iso)}
                  className={`h-14 px-1 py-1 rounded-xl border flex flex-col justify-between items-start text-left transition-all cursor-pointer overflow-hidden ${
                    isSelected
                      ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] shadow-sm'
                      : session
                        ? 'border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] hover:border-[var(--text-primary)]/40'
                        : isToday
                          ? 'border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="w-full flex items-center justify-between gap-0.5">
                    <span className="font-mono-tabular text-[11px] font-semibold leading-none">
                      {cell.day}
                    </span>
                    {session ? (
                      <Check
                        className={`w-2.5 h-2.5 shrink-0 stroke-[3] ${
                          isSelected ? 'text-[var(--accent-fg)]' : 'text-[#10B981]'
                        }`}
                      />
                    ) : hasLiveToday ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B] shrink-0" />
                    ) : null}
                  </div>

                  {session ? (
                    <div className="w-full space-y-0.5">
                      <div
                        className={`font-mono-tabular text-[8.5px] leading-none truncate ${
                          isSelected ? 'text-[var(--accent-fg)] opacity-90' : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {session.setsCompleted}s · {Math.round(toDisplayWeight(session.totalVolumeKg, unit) / 100) / 10}k
                      </div>
                      <div className="flex items-center gap-0.5 w-full">
                        {distinctMuscles.map((m) => (
                          <span
                            key={m}
                            className="h-1 flex-1 rounded-full"
                            style={{
                              backgroundColor: isSelected
                                ? 'var(--accent-fg)'
                                : MUSCLE_SHADE_PALETTE[m]?.primary || '#10B981',
                              opacity: isSelected ? 0.7 : 0.9,
                            }}
                          />
                        ))}
                        {distinctMuscles.length === 0 && (
                          <span
                            className="h-1 rounded-full bg-[#10B981]"
                            style={{ width: `${Math.round(intensityRatio * 100)}%` }}
                          />
                        )}
                      </div>
                    </div>
                  ) : (
                    <span
                      className={`w-full font-mono-tabular text-[8px] leading-tight truncate ${
                        isSelected
                          ? 'text-[var(--accent-fg)] opacity-85'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {cell.plan.shortLabel}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Minimal Calendar Legend */}
        <div className="flex items-center justify-between text-[10px] font-mono-tabular text-[var(--text-muted)] pt-1 border-t border-[var(--border-hairline)]">
          <span className="inline-flex items-center gap-1">
            <Check className="w-3 h-3 text-[#10B981] stroke-[3]" />
            Logged Session
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-1 rounded-full bg-[#10B981]" />
            Muscles Trained
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
            Live Today
          </span>
        </div>
      </div>

      {/* Selected Day Full Activity Log & Quick Logger */}
      <div className="rounded-2xl iron-card p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0">
            <div className="text-[11px] font-mono-tabular text-[var(--text-muted)] truncate whitespace-nowrap">
              {selectedDateTitle}
              {selectedIso === todayIso ? ' · Today' : ''}
            </div>
            <h3 className="mt-0.5 font-display text-base sm:text-lg font-semibold text-[var(--text-primary)] truncate">
              {selectedSession ? selectedSession.focusTitle : selectedPlan.focusTitle}
            </h3>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowQuickLogger((v) => !v)}
              className={`h-9 px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                showQuickLogger
                  ? 'border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log Data</span>
            </button>
            <button
              type="button"
              onClick={() => onStartDayPlan(selectedPlan, selectedIso)}
              className="h-9 px-3 rounded-xl bg-[var(--accent-bg)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center gap-1 hover:opacity-90 whitespace-nowrap cursor-pointer"
            >
              <span>Train</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Quick Exercise Logger Form for Selected Date */}
        {showQuickLogger && (
          <div className="p-3.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                <Dumbbell className="w-3.5 h-3.5" />
                Log Exercise for {selectedDateTitle}
              </span>
              <button
                type="button"
                onClick={() => setShowQuickLogger(false)}
                className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Close
              </button>
            </div>

            {/* Muscle Filter */}
            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              {(['All', ...ALL_MUSCLE_GROUPS] as const).map((mg) => (
                <button
                  key={mg}
                  type="button"
                  onClick={() => setLoggerMuscle(mg)}
                  className={`h-7 px-2 rounded-lg text-[10px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    loggerMuscle === mg
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {mg}
                </button>
              ))}
            </div>

            {/* Exercise Dropdown */}
            <div className="space-y-1">
              <label className="text-[10px] font-mono-tabular uppercase tracking-wider text-[var(--text-muted)]">
                Movement
              </label>
              <select
                value={loggerExerciseId}
                onChange={(e) => handleSelectLoggerExercise(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
              >
                {loggerExerciseOptions.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {isGoldenBestExercise(ex, equipmentMode) ? '★ ' : ''}
                    {ex.name} ({ex.muscleGroup})
                  </option>
                ))}
              </select>
            </div>

            {/* Weight / Reps / Sets / Min */}
            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="block text-[10px] font-mono-tabular text-[var(--text-muted)] mb-1">
                  Weight ({unit})
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={loggerWeightDisplay}
                  onChange={(e) => setLoggerWeightDisplay(e.target.value)}
                  className="w-full h-9 px-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-tabular text-xs text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono-tabular text-[var(--text-muted)] mb-1">
                  Reps
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={loggerReps}
                  onChange={(e) => setLoggerReps(e.target.value)}
                  className="w-full h-9 px-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-tabular text-xs text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono-tabular text-[var(--text-muted)] mb-1">
                  Sets
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={loggerSets}
                  onChange={(e) => setLoggerSets(e.target.value)}
                  className="w-full h-9 px-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-tabular text-xs text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono-tabular text-[var(--text-muted)] mb-1">
                  Mins
                </label>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={loggerDuration}
                  onChange={(e) => setLoggerDuration(e.target.value)}
                  className="w-full h-9 px-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-tabular text-xs text-[var(--text-primary)]"
                />
              </div>
            </div>

            <input
              type="text"
              placeholder="Optional note (e.g., Felt strong, slow eccentric)"
              value={loggerNote}
              onChange={(e) => setLoggerNote(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="text-[11px] font-mono-tabular text-[var(--text-secondary)]">
                +{Math.round(toDisplayWeight(previewVolKg, unit)).toLocaleString()} {unit} vol · 1RM{' '}
                {formatWeight(previewE1rmKg, unit)}
              </div>
              <button
                type="button"
                onClick={handleSubmitQuickLog}
                className="h-9 px-3.5 rounded-xl bg-[var(--accent-bg)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer hover:opacity-90"
              >
                Save to Day
              </button>
            </div>
          </div>
        )}

        {/* Live Uncommitted Today Sets Banner */}
        {liveWorkoutSummary && liveWorkoutSummary.totalSetsDone > 0 && (
          <div className="p-3.5 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-mono-tabular font-semibold uppercase tracking-wider text-[#F59E0B] flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5" />
                  Live Active Progress
                </div>
                <div className="text-xs text-[var(--text-primary)] font-mono-tabular mt-0.5">
                  {liveWorkoutSummary.totalSetsDone} sets done ·{' '}
                  {Math.round(toDisplayWeight(liveWorkoutSummary.totalVolKg, unit)).toLocaleString()}{' '}
                  {unit}
                </div>
              </div>
              <button
                type="button"
                onClick={onCommitTodaySession}
                className="h-8 px-3 rounded-lg bg-[var(--accent-bg)] text-[var(--accent-fg)] text-[11px] font-semibold whitespace-nowrap cursor-pointer"
              >
                Save to Log
              </button>
            </div>
            <div className="space-y-1">
              {liveWorkoutSummary.completedItems.map((item) => (
                <div
                  key={item.exerciseId}
                  className="flex items-center justify-between text-[11px] font-mono-tabular text-[var(--text-secondary)]"
                >
                  <span className="truncate pr-2">
                    {item.exerciseName} ({item.setsDone}/{item.totalSets} sets)
                  </span>
                  <span className="text-[var(--text-primary)] shrink-0">
                    {formatWeight(item.topWeightKg, unit)} × {item.topReps}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Logged Workout Breakdown for Selected Day */}
        {selectedSession ? (
          <div className="space-y-3 pt-1">
            {/* 4-Stat Logged Summary */}
            <div className="grid grid-cols-4 gap-1.5">
              <div className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                <div className="text-[9.5px] text-[var(--text-muted)]">Volume</div>
                <div className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)] mt-0.5 truncate">
                  {Math.round(toDisplayWeight(selectedSession.totalVolumeKg, unit)).toLocaleString()}{' '}
                  {unit}
                </div>
              </div>
              <div className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                <div className="text-[9.5px] text-[var(--text-muted)]">Sets</div>
                <div className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)] mt-0.5">
                  {selectedSession.setsCompleted}
                </div>
              </div>
              <div className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                <div className="text-[9.5px] text-[var(--text-muted)] inline-flex items-center gap-0.5">
                  <Clock className="w-2.5 h-2.5" /> Time
                </div>
                <div className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)] mt-0.5">
                  {selectedSession.durationMinutes}m
                </div>
              </div>
              <div className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                <div className="text-[9.5px] text-[var(--text-muted)]">Muscles</div>
                <div className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)] mt-0.5">
                  {selectedMusclesTrained.length}/11
                </div>
              </div>
            </div>

            {/* Muscles Trained Row */}
            {selectedMusclesTrained.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedMusclesTrained.map((mg) => {
                  const shade = MUSCLE_SHADE_PALETTE[mg];
                  return (
                    <button
                      key={mg}
                      type="button"
                      onClick={() => onInspectMuscle(mg)}
                      className="h-7 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 hover:border-[var(--border-strong)] cursor-pointer"
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: shade?.primary || '#10B981' }}
                      />
                      <span>{mg}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Logged Exercises Detail List */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase tracking-wider text-[var(--text-muted)]">
                <span>Logged Exercises ({selectedSession.exercises.length})</span>
                <span>Top Set · 1RM</span>
              </div>
              <div className="space-y-1.5">
                {selectedSession.exercises.map((ex) => {
                  const shade = MUSCLE_SHADE_PALETTE[ex.muscleGroup];
                  return (
                    <div
                      key={ex.exerciseId}
                      className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span
                          className="w-1 h-7 rounded-full shrink-0"
                          style={{ backgroundColor: shade?.primary || '#10B981' }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                            {ex.exerciseName}
                          </div>
                          <div className="text-[10px] font-mono-tabular text-[var(--text-muted)] truncate">
                            {ex.muscleGroup}
                            {ex.setsCompleted ? ` · ${ex.setsCompleted} sets` : ''}
                            {' · '}
                            {Math.round(toDisplayWeight(ex.volumeKg, unit)).toLocaleString()} {unit} vol
                          </div>
                          {ex.notes && (
                            <div className="text-[10px] text-[var(--text-secondary)] truncate mt-0.5">
                              “{ex.notes}”
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right font-mono-tabular">
                          <div className="text-xs font-semibold text-[var(--text-primary)]">
                            {formatWeight(ex.topWeightKg, unit)} × {ex.topReps}
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)]">
                            1RM {formatWeight(ex.estimated1RMKg, unit)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteLoggedExercise(selectedIso, ex.exerciseId)}
                          aria-label={`Remove ${ex.exerciseName} from log`}
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[#EF4444] hover:bg-[var(--bg-surface)] cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Session Note */}
            <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-[var(--text-muted)] inline-flex items-center gap-1">
                  <NotebookPen className="w-3 h-3" />
                  Day Notes
                </span>
                <button
                  type="button"
                  onClick={() => setEditingNote((v) => !v)}
                  className="text-[11px] font-medium text-[var(--text-primary)] hover:opacity-75 cursor-pointer"
                >
                  {editingNote ? 'Cancel' : selectedSession.notes ? 'Edit' : '+ Add Note'}
                </button>
              </div>
              {editingNote ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="Energy, soreness, PR notes..."
                    className="flex-1 h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onSaveDayNote(selectedIso, noteDraft);
                      setEditingNote(false);
                    }}
                    className="h-8 px-3 rounded-lg bg-[var(--accent-bg)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <p className="text-xs text-[var(--text-secondary)]">
                  {selectedSession.notes || 'No training notes saved for this day.'}
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex flex-col items-center text-center gap-2">
            <div className="text-xs font-medium text-[var(--text-primary)]">
              No completed session logged for {selectedDateTitle}
            </div>
            <p className="text-[11px] text-[var(--text-muted)] max-w-[260px]">
              Tap Log Data to record exercises, weights, and reps directly, or press Train to run today’s split.
            </p>
            {!showQuickLogger && (
              <button
                type="button"
                onClick={() => setShowQuickLogger(true)}
                className="mt-1 h-8 px-3 rounded-lg bg-[var(--accent-bg)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Log Exercises for This Day
              </button>
            )}
          </div>
        )}

        {/* Today's Fuel & Recovery Context when viewing Today */}
        {selectedIso === todayIso && (
          <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-1.5">
            <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-[var(--text-muted)]">
              Today’s Fuel & Recovery Log
            </div>
            <div className="grid grid-cols-3 gap-2 font-mono-tabular text-xs">
              <div className="flex items-center gap-1.5 text-[var(--text-primary)]">
                <Flame className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                <span className="truncate">
                  {nutritionTotalsToday.calories}/{nutritionTargets.calories}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[var(--text-primary)]">
                <Droplets className="w-3.5 h-3.5 text-[#06B6D4] shrink-0" />
                <span className="truncate">{(nutritionLog.waterMl / 1000).toFixed(1)}L</span>
              </div>
              <div className="text-right text-[var(--text-secondary)] truncate">
                {nutritionTotalsToday.protein}g P · {nutritionLog.sleepHours ?? 7.5}h sleep
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Planned 11-Muscle Targets & Daily Rotated Lifts */}
      <div className="rounded-2xl iron-card overflow-hidden">
        <button
          type="button"
          onClick={() => setShowPlannedRoutine((v) => !v)}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--bg-surface-elevated)] transition-colors"
        >
          <div className="min-w-0">
            <div className="font-display text-sm font-semibold text-[var(--text-primary)]">
              Recommended Daily Split & Targets
            </div>
            <div className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
              11 Muscle Groups · {dailyRotatedExercises.length} Daily Variation Lifts
            </div>
          </div>
          {showPlannedRoutine ? (
            <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {showPlannedRoutine && (
          <div className="px-4 pb-4 pt-1 border-t border-[var(--border-hairline)] space-y-3">
            <div className="grid grid-cols-4 gap-1 pt-2">
              {selectedPlan.muscles.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onInspectMuscle(m)}
                  className="h-7 px-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[10px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer flex items-center gap-1 min-w-0"
                >
                  <span
                    className="w-1 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: MUSCLE_SHADE_PALETTE[m].primary }}
                  />
                  <span className="truncate whitespace-nowrap">{m}</span>
                </button>
              ))}
            </div>

            {dailyRotatedExercises.length > 0 && (
              <div className="grid grid-cols-1 gap-1.5">
                {dailyRotatedExercises.map((ex) => {
                  const isGold = isGoldenBestExercise(ex, equipmentMode);
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => onInspectMuscle(ex.muscleGroup)}
                      className={`px-2.5 py-2 rounded-lg border flex items-center justify-between gap-2 min-w-0 text-left cursor-pointer transition-colors ${
                        isGold
                          ? 'border-[#D4AF37]/70 bg-[#D4AF37]/10'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        {isGold && <Star className="w-3 h-3 text-[#D4AF37] fill-current shrink-0" />}
                        <span className="text-xs font-medium text-[var(--text-primary)] truncate whitespace-nowrap">
                          {ex.name}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono-tabular text-[var(--text-muted)] shrink-0 whitespace-nowrap">
                        {ex.muscleGroup} · {getExerciseCategory(ex)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
