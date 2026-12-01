import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, BarChart2, CalendarDays, Settings as SettingsIcon } from 'lucide-react';
import { EXERCISES } from './data/exercises';
import {
  DEFAULT_SETTINGS,
  INITIAL_HISTORY,
  INITIAL_NUTRITION_LOG,
  getTodayIsoDate,
} from './data/seedData';
import {
  DailyNutritionLog,
  DailyVolumePreset,
  DailyWorkout,
  EquipmentMode,
  Exercise,
  HistoricalSession,
  MealEntry,
  MuscleGroup,
  UserSettings,
} from './types/fitness';
import {
  calculateE1RM,
  calculatePlateLoadout,
  computeDynamicNutritionTargets,
  computeInitialMuscleGrowth,
  findClosestDumbbellKg,
  generateModeRoutine,
  generatePersonalizedRoutine,
  getScheduledDayPlan,
  getSetsCountForPreset,
  getTargetRepsWithBonus,
  getWeekdayIndex,
  optimizeBarbellOrder,
  ScheduledDayPlan,
} from './utils/equipment';
import { triggerHaptic } from './utils/haptics';
import { DashboardBodyView } from './components/DashboardBodyView';
import { MuscleExercisesView } from './components/MuscleExercisesView';
import { WorkoutRoutineSection } from './components/WorkoutRoutineSection';
import { ExerciseDetailView } from './components/ExerciseDetailView';
import { MovementDetailView } from './components/MovementDetailView';
import { CalendarView } from './components/CalendarView';
import { CalendarQuickLogPayload } from './components/WorkoutCalendarPanel';
import { NutritionPanel } from './components/NutritionPanel';
import { AnalyticsView } from './components/AnalyticsView';
import { SettingsView } from './components/SettingsView';
import { OnboardingIntro } from './components/OnboardingIntro';
import { IronLabView } from './components/IronLabView';

type AppView =
  | 'dashboard'
  | 'calendar'
  | 'muscle-detail'
  | 'movement-detail'
  | 'workout'
  | 'exercise-detail'
  | 'diet'
  | 'iron-lab'
  | 'analytics'
  | 'settings';

const VIEW_LABELS: Record<AppView, string> = {
  dashboard: '',
  calendar: 'Training Calendar',
  'muscle-detail': 'Muscle Focus',
  'movement-detail': 'Movement Guide',
  workout: 'Workout Session',
  'exercise-detail': 'Movement Log',
  diet: 'Diet & Hydration',
  'iron-lab': 'Iron Lab',
  analytics: 'Analytics',
  settings: 'Settings',
};

const STORAGE_KEYS = {
  settings: 'ironcore_settings_v1',
  legacySettings: 'monolith_settings_v1',
  workout: 'ironcore_today_workout_v1',
  legacyWorkout: 'monolith_today_workout_v1',
  nutrition: 'ironcore_nutrition_v1',
  legacyNutrition: 'monolith_nutrition_v1',
  history: 'ironcore_history_v1',
  legacyHistory: 'monolith_history_v1',
  customExercises: 'ironcore_custom_exercises_v1',
  muscleGrowth: 'ironcore_muscle_growth_v1',
  legacyMuscleGrowth: 'monolith_muscle_growth_v1',
  lastGrowthDates: 'ironcore_muscle_growth_dates_v1',
  repProgression: 'ironcore_rep_progression_v1',
  legacyRepProgression: 'monolith_rep_progression_v1',
};

interface RepProgressionState {
  lastDate: string;
  bonusByExercise: Record<string, number>;
}

function loadStored<T>(key: string, fallback: T, legacyKey?: string): T {
  try {
    const raw = localStorage.getItem(key) || (legacyKey ? localStorage.getItem(legacyKey) : null);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const pageVariants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 22 : -18,
    scale: 0.99,
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -16 : 22,
    scale: 0.992,
  }),
};

const PAGE_TRANSITION = { duration: 0.28, ease: [0.16, 1, 0.3, 1] as const };

export default function App() {
  const [viewStack, setViewStack] = useState<AppView[]>(['dashboard']);
  const [navDirection, setNavDirection] = useState<1 | -1>(1);
  const currentView = viewStack[viewStack.length - 1];

  const [settings, setSettings] = useState<UserSettings>(() => {
    const raw = loadStored<Partial<UserSettings>>(
      STORAGE_KEYS.settings,
      DEFAULT_SETTINGS,
      STORAGE_KEYS.legacySettings
    );
    const rawMode = raw.equipmentMode as string | undefined;
    const migratedMode: EquipmentMode =
      rawMode === 'dumbbell'
        ? 'dumbbell_barbell'
        : rawMode === 'plate' || rawMode === 'all' || rawMode === 'dumbbell_barbell'
          ? rawMode
          : DEFAULT_SETTINGS.equipmentMode;
    return {
      ...DEFAULT_SETTINGS,
      ...raw,
      equipmentMode: migratedMode,
      hasCompletedOnboarding: Boolean(raw.hasCompletedOnboarding),
    };
  });

  const [history, setHistory] = useState<HistoricalSession[]>(() => {
    const raw = loadStored(STORAGE_KEYS.history, INITIAL_HISTORY, STORAGE_KEYS.legacyHistory);
    return raw.map((s) => ({
      ...s,
      exercises: s.exercises.map((ex) => ({
        ...ex,
        muscleGroup:
          (ex.muscleGroup as string) === 'Hamstrings & Glutes'
            ? ('Hamstrings' as MuscleGroup)
            : ex.muscleGroup,
      })),
    }));
  });

  const [customExercises] = useState<Exercise[]>(() =>
    loadStored<Exercise[]>(STORAGE_KEYS.customExercises, [])
  );

  const allExercises = useMemo(
    () => [...EXERCISES, ...customExercises],
    [customExercises]
  );

  const [repProgression, setRepProgression] = useState<RepProgressionState>(() => {
    const today = getTodayIsoDate();
    const stored = loadStored<RepProgressionState | null>(
      STORAGE_KEYS.repProgression,
      null,
      STORAGE_KEYS.legacyRepProgression
    );
    if (!stored) {
      return { lastDate: today, bonusByExercise: {} };
    }
    if (stored.lastDate === today) {
      return stored;
    }
    const nextBonus: Record<string, number> = { ...stored.bonusByExercise };
    EXERCISES.forEach((ex) => {
      nextBonus[ex.id] = Math.min(12, (nextBonus[ex.id] || 0) + 1);
    });
    return { lastDate: today, bonusByExercise: nextBonus };
  });

  const [muscleGrowth, setMuscleGrowth] = useState<Record<MuscleGroup, number>>(() => {
    const baseline = computeInitialMuscleGrowth(INITIAL_HISTORY);
    const stored = loadStored<Record<string, number> | null>(
      STORAGE_KEYS.muscleGrowth,
      null,
      STORAGE_KEYS.legacyMuscleGrowth
    );
    if (!stored) return baseline;
    return {
      Chest: stored.Chest ?? baseline.Chest,
      Back: stored.Back ?? baseline.Back,
      Shoulders: stored.Shoulders ?? baseline.Shoulders,
      Biceps: stored.Biceps ?? baseline.Biceps,
      Triceps: stored.Triceps ?? baseline.Triceps,
      Forearms: stored.Forearms ?? baseline.Forearms,
      Core: stored.Core ?? baseline.Core,
      Glutes: stored.Glutes ?? stored['Hamstrings & Glutes'] ?? baseline.Glutes,
      Quads: stored.Quads ?? baseline.Quads,
      Hamstrings: stored.Hamstrings ?? stored['Hamstrings & Glutes'] ?? baseline.Hamstrings,
      Calves: stored.Calves ?? baseline.Calves,
    };
  });

  const [lastGrowthDates, setLastGrowthDates] = useState<Record<string, string>>(() =>
    loadStored<Record<string, string>>(STORAGE_KEYS.lastGrowthDates, {})
  );

  const [nutritionLog, setNutritionLog] = useState<DailyNutritionLog>(() => {
    const stored = loadStored<DailyNutritionLog | null>(
      STORAGE_KEYS.nutrition,
      null,
      STORAGE_KEYS.legacyNutrition
    );
    const today = getTodayIsoDate();
    if (stored && stored.date === today) return stored;
    return INITIAL_NUTRITION_LOG();
  });

  const [activeMuscleFilter, setActiveMuscleFilter] = useState<'All' | MuscleGroup>('All');

  const [workout, setWorkout] = useState<DailyWorkout>(() => {
    const today = getTodayIsoDate();
    const stored = loadStored<DailyWorkout | null>(
      STORAGE_KEYS.workout,
      null,
      STORAGE_KEYS.legacyWorkout
    );
    const exerciseById = new Map(EXERCISES.map((e) => [e.id, e]));
    const matchesMode =
      stored &&
      stored.date === today &&
      stored.exercises.length > 0 &&
      stored.exercises.every((item) => {
        const meta = exerciseById.get(item.exerciseId);
        if (!meta) return true;
        if (settings.equipmentMode === 'plate') return meta.equipmentType === 'plate';
        if (settings.equipmentMode === 'dumbbell_barbell') {
          return meta.equipmentType === 'dumbbell' || meta.equipmentType === 'barbell';
        }
        return true;
      });

    if (matchesMode && stored) {
      return stored;
    }
    const todayOffset = getWeekdayIndex(today);
    const generated =
      settings.equipmentMode === 'all'
        ? generatePersonalizedRoutine(
            settings.splitType,
            todayOffset,
            settings.equipment,
            EXERCISES,
            repProgression.bonusByExercise,
            settings.dailyVolumePreset
          )
        : generateModeRoutine(
            settings.equipmentMode,
            'All',
            settings,
            EXERCISES,
            repProgression.bonusByExercise,
            undefined,
            todayOffset
          );
    return {
      date: today,
      focusTitle: generated.focusTitle,
      splitDayIndex: 0,
      exercises: generated.items,
    };
  });

  const [selectedDashboardMuscle, setSelectedDashboardMuscle] = useState<MuscleGroup>('Chest');
  const [selectedRoutineItemId, setSelectedRoutineItemId] = useState<string | null>(null);
  const [selectedGuideExercise, setSelectedGuideExercise] = useState<Exercise | null>(null);
  const [sessionJustSaved, setSessionJustSaved] = useState(false);
  const [restSecondsLeft, setRestSecondsLeft] = useState(0);

  const hapticOpts = {
    hapticsEnabled: settings.hapticsEnabled,
    soundEnabled: settings.soundEnabled,
  };

  const pushView = (next: AppView) => {
    triggerHaptic('tap', hapticOpts);
    setNavDirection(1);
    setViewStack((prev) => (prev[prev.length - 1] === next ? prev : [...prev, next]));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const popView = () => {
    triggerHaptic('tap', hapticOpts);
    setNavDirection(-1);
    setViewStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : ['dashboard']));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
  }, [settings.theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.workout, JSON.stringify(workout));
    } catch {
      // ignore
    }
  }, [workout]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.nutrition, JSON.stringify(nutritionLog));
    } catch {
      // ignore
    }
  }, [nutritionLog]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history));
    } catch {
      // ignore
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.muscleGrowth, JSON.stringify(muscleGrowth));
    } catch {
      // ignore
    }
  }, [muscleGrowth]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.lastGrowthDates, JSON.stringify(lastGrowthDates));
    } catch {
      // ignore
    }
  }, [lastGrowthDates]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.repProgression, JSON.stringify(repProgression));
    } catch {
      // ignore
    }
  }, [repProgression]);

  useEffect(() => {
    if (restSecondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setRestSecondsLeft((prev) => {
        if (prev <= 1) {
          triggerHaptic('milestone', hapticOpts);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [restSecondsLeft, settings.hapticsEnabled, settings.soundEnabled]);

  const completedSetsCount = useMemo(
    () =>
      workout.exercises.reduce(
        (s, item) => s + item.sets.filter((set) => set.completed).length,
        0
      ),
    [workout]
  );

  const isTrainingDay = completedSetsCount > 0 || workout.exercises.length > 0;

  const dynamicTargets = useMemo(
    () =>
      computeDynamicNutritionTargets(settings.nutritionTargets, {
        carbCyclingEnabled: settings.carbCyclingEnabled,
        isTrainingDay,
        completedSets: completedSetsCount,
        recoveryMode: settings.recoveryMode,
      }),
    [
      settings.nutritionTargets,
      settings.carbCyclingEnabled,
      settings.recoveryMode,
      isTrainingDay,
      completedSetsCount,
    ]
  );

  const recordMildDailyMuscleGrowth = (exerciseId: string) => {
    const ex = allExercises.find((e) => e.id === exerciseId);
    if (!ex) return;
    const today = getTodayIsoDate();
    if (lastGrowthDates[ex.muscleGroup] === today) return;

    setLastGrowthDates((prev) => ({
      ...prev,
      [ex.muscleGroup]: today,
    }));
    setMuscleGrowth((prev) => ({
      ...prev,
      [ex.muscleGroup]: Math.min(
        1,
        Math.round(((prev[ex.muscleGroup] ?? 0.14) + 0.07) * 100) / 100
      ),
    }));
  };

  const handleAdjustWater = (deltaMl: number) => {
    triggerHaptic(deltaMl > 0 ? 'water' : 'tap', hapticOpts);
    setNutritionLog((prev) => ({
      ...prev,
      waterMl: Math.max(0, prev.waterMl + deltaMl),
    }));
  };

  const handleAdjustCaffeine = (deltaMg: number) => {
    triggerHaptic('tap', hapticOpts);
    setNutritionLog((prev) => ({
      ...prev,
      caffeineMg: Math.max(0, Math.min(800, (prev.caffeineMg ?? 0) + deltaMg)),
    }));
  };

  const handleApplyDietGoalPreset = (goal: 'cut' | 'maintain' | 'lean_bulk') => {
    triggerHaptic('complete', hapticOpts);
    const bw = settings.bodyweightKg || 78;
    const baseKcal = Math.round(bw * 31);
    const offset = goal === 'cut' ? -350 : goal === 'lean_bulk' ? 250 : 0;
    const calories = Math.max(1500, Math.round((baseKcal + offset) / 10) * 10);
    const protein = Math.round(bw * (goal === 'cut' ? 2.3 : 2.1));
    const fat = Math.round((calories * 0.25) / 9);
    const carbs = Math.max(90, Math.round((calories - protein * 4 - fat * 9) / 4));
    const waterMl = Math.round((bw * 40) / 100) * 100;
    setSettings((prev) => ({
      ...prev,
      trainingGoal: goal === 'cut' ? 'fat_loss' : goal === 'lean_bulk' ? 'hypertrophy' : 'athletic',
      nutritionTargets: { calories, protein, carbs, fat, waterMl },
    }));
  };

  const handleAddMeal = (meal: Omit<MealEntry, 'id' | 'time'>) => {
    triggerHaptic('complete', hapticOpts);
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(
      2,
      '0'
    )}`;
    setNutritionLog((prev) => ({
      ...prev,
      meals: [
        ...prev.meals,
        {
          ...meal,
          id: `meal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          time,
        },
      ],
    }));
  };

  const handleRemoveMeal = (id: string) => {
    triggerHaptic('tap', hapticOpts);
    setNutritionLog((prev) => ({
      ...prev,
      meals: prev.meals.filter((m) => m.id !== id),
    }));
  };

  const handleUpdateSleep = (hours: number) => {
    triggerHaptic('tap', hapticOpts);
    setNutritionLog((prev) => ({ ...prev, sleepHours: hours }));
  };

  const handleUpdateReadiness = (score: number) => {
    triggerHaptic('toggle', hapticOpts);
    setNutritionLog((prev) => ({ ...prev, readinessScore: score }));
  };

  const handleToggleSupplement = (name: string) => {
    triggerHaptic('toggle', hapticOpts);
    setNutritionLog((prev) => {
      const cur = prev.supplementsTaken || [];
      const next = cur.includes(name) ? cur.filter((s) => s !== name) : [...cur, name];
      return { ...prev, supplementsTaken: next };
    });
  };

  const applyRoutineForMode = (
    nextSettings: UserSettings,
    nextMuscleFilter: 'All' | MuscleGroup,
    dayIndex = 0
  ) => {
    const todayIso = getTodayIsoDate();
    const effectiveOffset = dayIndex > 0 ? dayIndex : getWeekdayIndex(todayIso);
    const generated =
      nextSettings.equipmentMode === 'all' && nextMuscleFilter === 'All'
        ? generatePersonalizedRoutine(
            nextSettings.splitType,
            effectiveOffset,
            nextSettings.equipment,
            allExercises,
            repProgression.bonusByExercise,
            nextSettings.dailyVolumePreset
          )
        : generateModeRoutine(
            nextSettings.equipmentMode,
            nextMuscleFilter,
            nextSettings,
            allExercises,
            repProgression.bonusByExercise,
            undefined,
            effectiveOffset
          );

    setWorkout({
      date: todayIso,
      focusTitle: generated.focusTitle,
      splitDayIndex: dayIndex,
      exercises: generated.items,
    });
    setSessionJustSaved(false);
  };

  const handleCompleteOnboarding = (nextSettings: UserSettings) => {
    triggerHaptic('milestone', {
      hapticsEnabled: nextSettings.hapticsEnabled,
      soundEnabled: nextSettings.soundEnabled,
    });
    setSettings(nextSettings);
    applyRoutineForMode(nextSettings, 'All', 0);
    setViewStack(['dashboard']);
  };

  const handleStartDayPlan = (plan: ScheduledDayPlan, isoDate: string) => {
    triggerHaptic('complete', hapticOpts);
    const dayOffset = getWeekdayIndex(isoDate);
    const generated = generateModeRoutine(
      settings.equipmentMode,
      plan.muscles,
      settings,
      allExercises,
      repProgression.bonusByExercise,
      plan.focusTitle,
      dayOffset
    );
    setActiveMuscleFilter('All');
    setWorkout({
      date: isoDate,
      focusTitle: generated.focusTitle,
      splitDayIndex: 0,
      exercises: generated.items,
    });
    setSessionJustSaved(false);
    pushView('workout');
  };

  const handleChangeOneTimePlateWeight = (weightKg: number) => {
    triggerHaptic('toggle', hapticOpts);
    const nextSettings = { ...settings, selectedPlateWeightKg: weightKg };
    setSettings(nextSettings);

    setWorkout((prev) => ({
      ...prev,
      exercises: prev.exercises.map((item) => {
        const meta = allExercises.find((e) => e.id === item.exerciseId);
        if (!meta || meta.equipmentType !== 'plate') return item;
        return {
          ...item,
          prescribedWeightKg: weightKg,
          sets: item.sets.map((s) => ({ ...s, weightKg })),
        };
      }),
    }));
  };

  const handleChangeTargetMuscle = (muscle: 'All' | MuscleGroup) => {
    triggerHaptic('toggle', hapticOpts);
    setActiveMuscleFilter(muscle);
    applyRoutineForMode(settings, muscle, workout.splitDayIndex);
  };

  const handleSelectSplitDay = (dayIndex: number) => {
    triggerHaptic('toggle', hapticOpts);
    applyRoutineForMode(settings, activeMuscleFilter, dayIndex);
  };

  const handleRegenerateRoutine = () => {
    triggerHaptic('complete', hapticOpts);
    applyRoutineForMode(settings, activeMuscleFilter, workout.splitDayIndex);
  };

  const handleOptimizePlateOrder = () => {
    triggerHaptic('toggle', hapticOpts);
    setWorkout((prev) => ({
      ...prev,
      exercises: optimizeBarbellOrder(prev.exercises, allExercises),
    }));
  };

  const handleMoveExercise = (routineItemId: string, direction: -1 | 1) => {
    triggerHaptic('tap', hapticOpts);
    setWorkout((prev) => {
      const idx = prev.exercises.findIndex((e) => e.id === routineItemId);
      const targetIdx = idx + direction;
      if (idx < 0 || targetIdx < 0 || targetIdx >= prev.exercises.length) return prev;
      const copy = [...prev.exercises];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return { ...prev, exercises: copy };
    });
  };

  const handleSwapExercise = (routineItemId: string) => {
    triggerHaptic('toggle', hapticOpts);
    setWorkout((prev) => {
      const item = prev.exercises.find((e) => e.id === routineItemId);
      if (!item) return prev;
      const currentMeta = allExercises.find((e) => e.id === item.exerciseId);
      if (!currentMeta) return prev;

      const candidates = allExercises.filter((ex) => {
        if (ex.muscleGroup !== currentMeta.muscleGroup) return false;
        if (settings.equipmentMode === 'plate') return ex.equipmentType === 'plate';
        if (settings.equipmentMode === 'dumbbell_barbell') {
          return ex.equipmentType === 'dumbbell' || ex.equipmentType === 'barbell';
        }
        return true;
      });
      if (candidates.length <= 1) return prev;

      const curIdx = candidates.findIndex((c) => c.id === currentMeta.id);
      const nextEx = candidates[(curIdx + 1) % candidates.length];

      let prescribedWeightKg = nextEx.defaultTargetWeightKg;
      if (nextEx.equipmentType === 'plate') {
        prescribedWeightKg = settings.selectedPlateWeightKg || 10;
      } else if (nextEx.equipmentType === 'dumbbell') {
        prescribedWeightKg =
          settings.equipmentMode === 'dumbbell_barbell'
            ? settings.selectedDumbbellWeightKg || 15
            : findClosestDumbbellKg(
                nextEx.defaultTargetWeightKg,
                settings.equipment.availableDumbbellsKg
              );
      } else if (nextEx.equipmentType === 'barbell') {
        prescribedWeightKg = calculatePlateLoadout(
          nextEx.defaultTargetWeightKg,
          settings.equipment
        ).achievableWeightKg;
      } else {
        prescribedWeightKg = 0;
      }

      const repCount = getTargetRepsWithBonus(
        nextEx.defaultReps,
        repProgression.bonusByExercise[nextEx.id] || 0
      );
      const setsCount = getSetsCountForPreset(
        nextEx.defaultSets,
        settings.dailyVolumePreset
      );

      return {
        ...prev,
        exercises: prev.exercises.map((e) =>
          e.id === routineItemId
            ? {
                ...e,
                exerciseId: nextEx.id,
                prescribedWeightKg,
                targetReps: String(repCount),
                sets: Array.from({ length: setsCount }, (_, idx) => ({
                  id: `${nextEx.id}-set-${idx + 1}-${Date.now()}`,
                  weightKg: prescribedWeightKg,
                  reps: repCount,
                  rpe: 8,
                  completed: false,
                })),
              }
            : e
        ),
      };
    });
  };

  const handleUpdateVolumePreset = (preset: DailyVolumePreset) => {
    triggerHaptic('toggle', hapticOpts);
    const nextSettings = { ...settings, dailyVolumePreset: preset };
    setSettings(nextSettings);
    applyRoutineForMode(nextSettings, activeMuscleFilter, workout.splitDayIndex);
  };

  const handleUpdateRestPreset = (seconds: 45 | 60 | 90 | 120) => {
    triggerHaptic('toggle', hapticOpts);
    setSettings((prev) => ({ ...prev, defaultRestSeconds: seconds }));
  };

  const handleUpdateNotes = (routineItemId: string, notes: string) => {
    setWorkout((prev) => ({
      ...prev,
      exercises: prev.exercises.map((item) =>
        item.id === routineItemId ? { ...item, notes } : item
      ),
    }));
  };

  const handleToggleSetComplete = (routineItemId: string, setId: string) => {
    let completedExerciseId: string | null = null;
    setWorkout((prev) => {
      let allCompletedNow = false;
      let toggledToDone = false;

      const updated = prev.exercises.map((item) => {
        if (item.id !== routineItemId) return item;
        return {
          ...item,
          sets: item.sets.map((s) => {
            if (s.id !== setId) return s;
            toggledToDone = !s.completed;
            if (toggledToDone) {
              completedExerciseId = item.exerciseId;
            }
            return { ...s, completed: !s.completed };
          }),
        };
      });

      const total = updated.reduce((a, b) => a + b.sets.length, 0);
      const done = updated.reduce((a, b) => a + b.sets.filter((s) => s.completed).length, 0);
      allCompletedNow = total > 0 && done === total;

      triggerHaptic(
        allCompletedNow ? 'milestone' : toggledToDone ? 'complete' : 'tap',
        hapticOpts
      );

      return { ...prev, exercises: updated };
    });

    if (completedExerciseId) {
      recordMildDailyMuscleGrowth(completedExerciseId);
    }
  };

  const handleQuickTickNextSet = (routineItemId: string) => {
    const item = workout.exercises.find((e) => e.id === routineItemId);
    if (!item) return;
    const nextIncomplete = item.sets.find((s) => !s.completed);
    if (!nextIncomplete) return;
    handleToggleSetComplete(routineItemId, nextIncomplete.id);
    setRestSecondsLeft(settings.defaultRestSeconds || 90);
  };

  const handleUpdateExerciseWeight = (routineItemId: string, weightKg: number) => {
    triggerHaptic('tap', hapticOpts);
    setWorkout((prev) => ({
      ...prev,
      exercises: prev.exercises.map((item) => {
        if (item.id !== routineItemId) return item;
        return {
          ...item,
          prescribedWeightKg: weightKg,
          sets: item.sets.map((s) => ({ ...s, weightKg })),
        };
      }),
    }));
  };

  const handleUpdateSetReps = (routineItemId: string, setId: string, reps: number) => {
    triggerHaptic('tap', hapticOpts);
    setWorkout((prev) => ({
      ...prev,
      exercises: prev.exercises.map((item) => {
        if (item.id !== routineItemId) return item;
        return {
          ...item,
          sets: item.sets.map((s) => (s.id === setId ? { ...s, reps } : s)),
        };
      }),
    }));
  };

  const handleAddSet = (routineItemId: string) => {
    triggerHaptic('tap', hapticOpts);
    setWorkout((prev) => ({
      ...prev,
      exercises: prev.exercises.map((item) => {
        if (item.id !== routineItemId) return item;
        const last = item.sets[item.sets.length - 1];
        return {
          ...item,
          sets: [
            ...item.sets,
            {
              id: `set-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              weightKg: item.prescribedWeightKg,
              reps: last ? last.reps : 10,
              rpe: 8,
              completed: false,
            },
          ],
        };
      }),
    }));
  };

  const handleToggleSuperset = (routineItemId: string) => {
    triggerHaptic('toggle', hapticOpts);
    setWorkout((prev) => ({
      ...prev,
      exercises: prev.exercises.map((item) => {
        if (item.id !== routineItemId) return item;
        const nextGroup =
          item.supersetGroup === 'A'
            ? 'B'
            : item.supersetGroup === 'B'
              ? undefined
              : 'A';
        return { ...item, supersetGroup: nextGroup };
      }),
    }));
  };

  const handleRemoveExercise = (routineItemId: string) => {
    triggerHaptic('tap', hapticOpts);
    setWorkout((prev) => ({
      ...prev,
      exercises: prev.exercises.filter((e) => e.id !== routineItemId),
    }));
  };

  const handleCompleteSession = () => {
    const exerciseMap = new Map(allExercises.map((e) => [e.id, e]));
    let totalVolKg = 0;
    let totalSetsDone = 0;

    const loggedExercises: HistoricalSession['exercises'] = [];

    workout.exercises.forEach((item) => {
      const doneSets = item.sets.filter((s) => s.completed);
      if (doneSets.length === 0) return;

      const meta = exerciseMap.get(item.exerciseId);
      if (!meta) return;

      recordMildDailyMuscleGrowth(meta.id);

      let exVol = 0;
      let topWeight = 0;
      let topReps = 0;
      let bestE1rm = 0;

      doneSets.forEach((s) => {
        const effWeight = s.weightKg > 0 ? s.weightKg : 1;
        exVol += effWeight * s.reps;
        const e1rm = calculateE1RM(s.weightKg, s.reps);
        if (e1rm >= bestE1rm) {
          bestE1rm = e1rm;
          topWeight = s.weightKg;
          topReps = s.reps;
        }
      });

      totalVolKg += exVol;
      totalSetsDone += doneSets.length;

      loggedExercises.push({
        exerciseId: meta.id,
        exerciseName: meta.name,
        muscleGroup: meta.muscleGroup,
        topWeightKg: topWeight,
        topReps,
        estimated1RMKg: bestE1rm,
        volumeKg: Math.round(exVol),
        setsCompleted: doneSets.length,
        notes: item.notes,
      });
    });

    if (totalSetsDone === 0) return;

    triggerHaptic('milestone', hapticOpts);

    const sessionDate = workout.date || getTodayIsoDate();
    const newSession: HistoricalSession = {
      id: `session-${Date.now()}`,
      date: sessionDate,
      focusTitle: workout.focusTitle,
      durationMinutes: Math.max(25, totalSetsDone * 3),
      totalVolumeKg: Math.round(totalVolKg),
      setsCompleted: totalSetsDone,
      exercises: loggedExercises,
    };

    setHistory((prev) => {
      const existing = prev.find((s) => s.date === sessionDate);
      const mergedSession = existing?.notes ? { ...newSession, notes: existing.notes } : newSession;
      const filtered = prev.filter((s) => s.date !== sessionDate);
      return [...filtered, mergedSession];
    });
    setSessionJustSaved(true);
  };

  const handleLogCalendarExercise = (isoDate: string, payload: CalendarQuickLogPayload) => {
    const meta = allExercises.find((e) => e.id === payload.exerciseId);
    if (!meta) return;

    triggerHaptic('complete', hapticOpts);
    if (isoDate === getTodayIsoDate()) {
      recordMildDailyMuscleGrowth(meta.id);
    }

    const effWeight = payload.weightKg > 0 ? payload.weightKg : 1;
    const addedVolKg = Math.round(effWeight * payload.reps * payload.sets);
    const e1rm = calculateE1RM(payload.weightKg, payload.reps);
    const addDuration = payload.durationMinutes || Math.max(5, payload.sets * 3);

    setHistory((prev) => {
      const existing = prev.find((s) => s.date === isoDate);
      if (!existing) {
        const plan = getScheduledDayPlan(isoDate);
        const created: HistoricalSession = {
          id: `session-${Date.now()}`,
          date: isoDate,
          focusTitle: plan.focusTitle,
          durationMinutes: addDuration,
          totalVolumeKg: addedVolKg,
          setsCompleted: payload.sets,
          notes: payload.note,
          exercises: [
            {
              exerciseId: meta.id,
              exerciseName: meta.name,
              muscleGroup: meta.muscleGroup,
              topWeightKg: payload.weightKg,
              topReps: payload.reps,
              estimated1RMKg: e1rm,
              volumeKg: addedVolKg,
              setsCompleted: payload.sets,
              notes: payload.note,
            },
          ],
        };
        return [...prev, created];
      }

      const prevExIdx = existing.exercises.findIndex((e) => e.exerciseId === meta.id);
      const nextExercises = [...existing.exercises];
      if (prevExIdx >= 0) {
        const cur = nextExercises[prevExIdx];
        const useNewBest = e1rm >= cur.estimated1RMKg;
        nextExercises[prevExIdx] = {
          ...cur,
          topWeightKg: useNewBest ? payload.weightKg : cur.topWeightKg,
          topReps: useNewBest ? payload.reps : cur.topReps,
          estimated1RMKg: Math.max(cur.estimated1RMKg, e1rm),
          volumeKg: cur.volumeKg + addedVolKg,
          setsCompleted: (cur.setsCompleted || 3) + payload.sets,
          notes: payload.note || cur.notes,
        };
      } else {
        nextExercises.push({
          exerciseId: meta.id,
          exerciseName: meta.name,
          muscleGroup: meta.muscleGroup,
          topWeightKg: payload.weightKg,
          topReps: payload.reps,
          estimated1RMKg: e1rm,
          volumeKg: addedVolKg,
          setsCompleted: payload.sets,
          notes: payload.note,
        });
      }

      const updated: HistoricalSession = {
        ...existing,
        durationMinutes: existing.durationMinutes + addDuration,
        totalVolumeKg: existing.totalVolumeKg + addedVolKg,
        setsCompleted: existing.setsCompleted + payload.sets,
        notes: payload.note && !existing.notes ? payload.note : existing.notes,
        exercises: nextExercises,
      };
      return prev.map((s) => (s.date === isoDate ? updated : s));
    });
  };

  const handleDeleteLoggedExercise = (isoDate: string, exerciseId: string) => {
    triggerHaptic('tap', hapticOpts);
    setHistory((prev) =>
      prev.flatMap((s) => {
        if (s.date !== isoDate) return [s];
        const removed = s.exercises.find((e) => e.exerciseId === exerciseId);
        const remaining = s.exercises.filter((e) => e.exerciseId !== exerciseId);
        if (remaining.length === 0) return [];
        const removedVol = removed ? removed.volumeKg : 0;
        const removedSets = removed?.setsCompleted || 3;
        return [
          {
            ...s,
            totalVolumeKg: Math.max(0, s.totalVolumeKg - removedVol),
            setsCompleted: Math.max(remaining.length, s.setsCompleted - removedSets),
            exercises: remaining,
          },
        ];
      })
    );
  };

  const handleSaveDayNote = (isoDate: string, note: string) => {
    triggerHaptic('tap', hapticOpts);
    setHistory((prev) =>
      prev.map((s) => (s.date === isoDate ? { ...s, notes: note.trim() || undefined } : s))
    );
  };

  const handleUpdateSettings = (updater: (prev: UserSettings) => UserSettings) => {
    triggerHaptic('toggle', hapticOpts);
    const next = updater(settings);
    const equipmentChanged =
      next.equipmentMode !== settings.equipmentMode ||
      next.selectedDumbbellWeightKg !== settings.selectedDumbbellWeightKg ||
      next.selectedPlateWeightKg !== settings.selectedPlateWeightKg ||
      next.splitType !== settings.splitType ||
      next.dailyVolumePreset !== settings.dailyVolumePreset ||
      next.equipment.hasBarbell !== settings.equipment.hasBarbell;

    setSettings(next);
    if (equipmentChanged) {
      applyRoutineForMode(next, activeMuscleFilter, 0);
    }
  };

  const handleResetDefaults = () => {
    triggerHaptic('toggle', hapticOpts);
    const reset = { ...DEFAULT_SETTINGS, hasCompletedOnboarding: true };
    setSettings(reset);
    setHistory(INITIAL_HISTORY);
    setNutritionLog(INITIAL_NUTRITION_LOG());
    setMuscleGrowth(computeInitialMuscleGrowth(INITIAL_HISTORY));
    setLastGrowthDates({});
    setRepProgression({ lastDate: getTodayIsoDate(), bonusByExercise: {} });
    setActiveMuscleFilter('All');
    applyRoutineForMode(reset, 'All', 0);
    setSessionJustSaved(false);
  };

  const formattedDate = useMemo(() => {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }, []);

  const selectedIndex = workout.exercises.findIndex((e) => e.id === selectedRoutineItemId);
  const selectedRoutineItem = selectedIndex >= 0 ? workout.exercises[selectedIndex] : null;
  const selectedExerciseObj = selectedRoutineItem
    ? allExercises.find((e) => e.id === selectedRoutineItem.exerciseId) || null
    : null;

  const isDashboard = currentView === 'dashboard';

  return (
    <div className="min-h-[100dvh] w-full bg-[#020306] flex justify-center">
      {/* Strict Android Portrait Viewport Shell (Zero notification bar) */}
      <div
        className="w-full max-w-[430px] min-h-[100dvh] flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] sm:border-x sm:border-[var(--border-hairline)] sm:shadow-2xl transition-colors duration-300 relative overflow-x-hidden"
        style={{ backgroundImage: 'var(--bg-radial)' }}
      >
        {!settings.hasCompletedOnboarding ? (
          <OnboardingIntro
            initialSettings={settings}
            onComplete={handleCompleteOnboarding}
          />
        ) : (
          <>
            {/* Compact Top App Bar: Calendar, Analytics & Settings icons in top-right on Dashboard; Back + Title on sub-pages */}
            <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/82 backdrop-blur-xl">
              <div className="px-4 h-14 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  {!isDashboard && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      onClick={popView}
                      aria-label="Back"
                      className="h-9 px-2.5 rounded-xl iron-card-interactive inline-flex items-center gap-1 text-xs font-medium text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back</span>
                    </motion.button>
                  )}

                  <span className="inline-flex items-center gap-1.5 font-display text-[15px] font-bold tracking-[0.18em] text-[var(--text-primary)] whitespace-nowrap shrink-0">
                    <svg
                      viewBox="0 0 20 20"
                      className="w-4 h-4 shrink-0"
                      aria-hidden="true"
                    >
                      <polygon
                        points="6,2 14,2 18,6 18,14 14,18 6,18 2,14 2,6"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                      />
                      <circle cx="10" cy="10" r="3" fill="currentColor" />
                    </svg>
                    <span>IRONCORE</span>
                  </span>

                  <span className="h-3.5 w-px bg-[var(--border-hairline)] shrink-0" aria-hidden="true" />

                  <span className="text-[11px] font-mono-tabular text-[var(--text-muted)] whitespace-nowrap truncate">
                    {isDashboard
                      ? formattedDate
                      : currentView === 'muscle-detail'
                        ? selectedDashboardMuscle
                        : currentView === 'movement-detail'
                          ? selectedGuideExercise?.name || 'Movement Guide'
                          : VIEW_LABELS[currentView]}
                  </span>
                </div>

                {/* Top-Right Icons ONLY on Dashboard: Calendar, Analytics, Settings */}
                {isDashboard && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      onClick={() => pushView('calendar')}
                      title="Training Calendar"
                      aria-label="Open Training Calendar"
                      className="h-10 w-10 rounded-xl iron-card-interactive flex items-center justify-center text-[var(--text-primary)] cursor-pointer shrink-0"
                    >
                      <CalendarDays className="w-4 h-4" />
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      onClick={() => pushView('analytics')}
                      title="Analytics"
                      aria-label="Open Analytics"
                      className="h-10 w-10 rounded-xl iron-card-interactive flex items-center justify-center text-[var(--text-primary)] cursor-pointer shrink-0"
                    >
                      <BarChart2 className="w-4 h-4" />
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      onClick={() => pushView('settings')}
                      title="Settings & Equipment"
                      aria-label="Open Settings"
                      className="h-10 w-10 rounded-xl iron-card-interactive flex items-center justify-center text-[var(--text-primary)] cursor-pointer shrink-0"
                    >
                      <SettingsIcon className="w-4 h-4" />
                    </motion.button>
                  </div>
                )}
              </div>
            </header>

            {/* Extra-Smooth Directional Full-Screen Page Stack */}
            <AnimatePresence mode="wait" custom={navDirection}>
              {currentView === 'dashboard' && (
                <motion.main
                  key="dashboard"
                  custom={navDirection}
                  variants={pageVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={PAGE_TRANSITION}
                  className="flex-1 w-full flex flex-col min-h-0"
                >
                  <DashboardBodyView
                    theme={settings.theme}
                    athleteName={settings.athleteName || 'Athlete'}
                    equipmentMode={settings.equipmentMode}
                    selectedPlateWeightKg={settings.selectedPlateWeightKg}
                    selectedDumbbellWeightKg={settings.selectedDumbbellWeightKg}
                    unit={settings.unit}
                    exercises={allExercises}
                    workout={workout}
                    history={history}
                    weeklyGoal={settings.weeklySessionGoal}
                    readinessScore={nutritionLog.readinessScore ?? 4}
                    muscleGrowth={muscleGrowth}
                    onSelectMuscle={(muscle) => {
                      setSelectedDashboardMuscle(muscle);
                      pushView('muscle-detail');
                    }}
                    onStartWorkoutClick={() => pushView('workout')}
                    onStartDayPlan={handleStartDayPlan}
                    onOpenLab={() => pushView('iron-lab')}
                    onOpenDiet={() => pushView('diet')}
                  />
                </motion.main>
              )}

              {currentView === 'calendar' && (
                <motion.main
                  key="calendar"
                  custom={navDirection}
                  variants={pageVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={PAGE_TRANSITION}
                  className="flex-1 w-full px-4 py-4"
                >
                  <CalendarView
                    history={history}
                    exercises={allExercises}
                    equipmentMode={settings.equipmentMode}
                    weeklyGoal={settings.weeklySessionGoal}
                    unit={settings.unit}
                    workout={workout}
                    nutritionLog={nutritionLog}
                    nutritionTargets={dynamicTargets}
                    onStartDayPlan={handleStartDayPlan}
                    onInspectMuscle={(muscle) => {
                      setSelectedDashboardMuscle(muscle);
                      pushView('muscle-detail');
                    }}
                    onLogExercise={handleLogCalendarExercise}
                    onDeleteLoggedExercise={handleDeleteLoggedExercise}
                    onSaveDayNote={handleSaveDayNote}
                    onCommitTodaySession={handleCompleteSession}
                  />
                </motion.main>
              )}

              {currentView === 'muscle-detail' && (
                <motion.main
                  key={`muscle-${selectedDashboardMuscle}`}
                  custom={navDirection}
                  variants={pageVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={PAGE_TRANSITION}
                  className="flex-1 w-full px-4 py-4"
                >
                  <MuscleExercisesView
                    muscle={selectedDashboardMuscle}
                    exercises={allExercises}
                    settings={settings}
                    repBonusByExercise={repProgression.bonusByExercise}
                    onInspectExercise={(ex) => {
                      setSelectedGuideExercise(ex);
                      pushView('movement-detail');
                    }}
                  />
                </motion.main>
              )}

              {currentView === 'movement-detail' && selectedGuideExercise && (
                <motion.main
                  key={`movement-${selectedGuideExercise.id}`}
                  custom={navDirection}
                  variants={pageVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={PAGE_TRANSITION}
                  className="flex-1 w-full px-4 py-4"
                >
                  <MovementDetailView
                    exercise={selectedGuideExercise}
                    settings={settings}
                    dailyRepBonus={repProgression.bonusByExercise[selectedGuideExercise.id] || 0}
                  />
                </motion.main>
              )}

              {currentView === 'workout' && (
                <motion.main
                  key="workout"
                  custom={navDirection}
                  variants={pageVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={PAGE_TRANSITION}
                  className="flex-1 w-full px-4 py-4"
                >
                  <WorkoutRoutineSection
                    workout={workout}
                    exercises={allExercises}
                    history={history}
                    settings={settings}
                    activeMuscleFilter={activeMuscleFilter}
                    repBonusByExercise={repProgression.bonusByExercise}
                    onChangeOneTimePlateWeight={handleChangeOneTimePlateWeight}
                    onChangeTargetMuscle={handleChangeTargetMuscle}
                    onSelectSplitDay={handleSelectSplitDay}
                    onRegenerateRoutine={handleRegenerateRoutine}
                    onOptimizePlateOrder={handleOptimizePlateOrder}
                    onMoveExercise={handleMoveExercise}
                    onSwapExercise={handleSwapExercise}
                    onUpdateVolumePreset={handleUpdateVolumePreset}
                    onUpdateRestPreset={handleUpdateRestPreset}
                    onQuickTickNextSet={handleQuickTickNextSet}
                    onSelectExerciseItem={(item) => {
                      setSelectedRoutineItemId(item.id);
                      pushView('exercise-detail');
                    }}
                    onBrowseMuscle={(muscle) => {
                      setSelectedDashboardMuscle(muscle);
                      pushView('muscle-detail');
                    }}
                    onOpenEquipmentSettings={() => pushView('settings')}
                    onCompleteSession={handleCompleteSession}
                    sessionJustSaved={sessionJustSaved}
                    restSecondsLeft={restSecondsLeft}
                    onStartRestTimer={(sec) => {
                      triggerHaptic('tap', hapticOpts);
                      setRestSecondsLeft(sec);
                    }}
                  />
                </motion.main>
              )}

              {currentView === 'exercise-detail' && selectedRoutineItem && selectedExerciseObj && (
                <motion.main
                  key={`exercise-detail-${selectedRoutineItem.id}`}
                  custom={navDirection}
                  variants={pageVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={PAGE_TRANSITION}
                  className="flex-1 w-full px-4 py-4"
                >
                  <ExerciseDetailView
                    routineItem={selectedRoutineItem}
                    exercise={selectedExerciseObj}
                    settings={settings}
                    history={history}
                    dailyRepBonus={repProgression.bonusByExercise[selectedExerciseObj.id] || 0}
                    onToggleSetComplete={handleToggleSetComplete}
                    onUpdateExerciseWeight={handleUpdateExerciseWeight}
                    onUpdateSetReps={handleUpdateSetReps}
                    onUpdateNotes={handleUpdateNotes}
                    onAddSet={handleAddSet}
                    onToggleSuperset={handleToggleSuperset}
                    onRemoveExercise={handleRemoveExercise}
                    hasPrev={selectedIndex > 0}
                    hasNext={selectedIndex >= 0 && selectedIndex < workout.exercises.length - 1}
                    onPrevExercise={() => {
                      if (selectedIndex > 0) {
                        triggerHaptic('tap', hapticOpts);
                        setSelectedRoutineItemId(workout.exercises[selectedIndex - 1].id);
                      }
                    }}
                    onNextExercise={() => {
                      if (selectedIndex >= 0 && selectedIndex < workout.exercises.length - 1) {
                        triggerHaptic('tap', hapticOpts);
                        setSelectedRoutineItemId(workout.exercises[selectedIndex + 1].id);
                      }
                    }}
                    restSecondsLeft={restSecondsLeft}
                    onStartRestTimer={(sec) => {
                      triggerHaptic('tap', hapticOpts);
                      setRestSecondsLeft(sec);
                    }}
                    onBack={popView}
                  />
                </motion.main>
              )}

              {currentView === 'diet' && (
                <motion.main
                  key="diet"
                  custom={navDirection}
                  variants={pageVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={PAGE_TRANSITION}
                  className="flex-1 w-full px-4 py-4"
                >
                  <NutritionPanel
                    log={nutritionLog}
                    targets={dynamicTargets}
                    bodyweightKg={settings.bodyweightKg || 78}
                    unit={settings.unit}
                    carbCyclingEnabled={settings.carbCyclingEnabled}
                    recoveryMode={settings.recoveryMode}
                    isTrainingDay={isTrainingDay}
                    sweatBonusMl={dynamicTargets.sweatBonusMl}
                    onAddMeal={handleAddMeal}
                    onRemoveMeal={handleRemoveMeal}
                    onAdjustWater={handleAdjustWater}
                    onAdjustCaffeine={handleAdjustCaffeine}
                    onUpdateSleep={handleUpdateSleep}
                    onUpdateReadiness={handleUpdateReadiness}
                    onToggleSupplement={handleToggleSupplement}
                    onApplyDietGoalPreset={handleApplyDietGoalPreset}
                  />
                </motion.main>
              )}

              {currentView === 'iron-lab' && (
                <motion.main
                  key="iron-lab"
                  custom={navDirection}
                  variants={pageVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={PAGE_TRANSITION}
                  className="flex-1 w-full px-4 py-4"
                >
                  <IronLabView settings={settings} />
                </motion.main>
              )}

              {currentView === 'analytics' && (
                <motion.main
                  key="analytics"
                  custom={navDirection}
                  variants={pageVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={PAGE_TRANSITION}
                  className="flex-1 w-full px-4 py-4"
                >
                  <AnalyticsView
                    history={history}
                    nutritionLog={nutritionLog}
                    settings={settings}
                    exercises={allExercises}
                    workout={workout}
                    todayCompletedSets={completedSetsCount}
                    muscleGrowth={muscleGrowth}
                  />
                </motion.main>
              )}

              {currentView === 'settings' && (
                <motion.main
                  key="settings"
                  custom={navDirection}
                  variants={pageVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={PAGE_TRANSITION}
                  className="flex-1 w-full px-4 py-4"
                >
                  <SettingsView
                    settings={settings}
                    onUpdateSettings={handleUpdateSettings}
                    onResetDefaults={handleResetDefaults}
                    onReplayOnboarding={() => {
                      triggerHaptic('tap', hapticOpts);
                      setSettings((prev) => ({ ...prev, hasCompletedOnboarding: false }));
                    }}
                  />
                </motion.main>
              )}
            </AnimatePresence>

            {/* Floating Active Rest Timer Bar during workout/movement log */}
            <AnimatePresence>
              {restSecondsLeft > 0 &&
                (currentView === 'workout' || currentView === 'exercise-detail') && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 20 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="sticky bottom-3 mx-4 mb-3 px-3.5 py-2.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)]/95 backdrop-blur-md shadow-xl flex items-center justify-between gap-2 z-40"
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-[var(--text-muted)]">
                        Rest Timer
                      </div>
                      <div className="font-mono-tabular text-base font-semibold text-[var(--text-primary)]">
                        {Math.floor(restSecondsLeft / 60)}:
                        {String(restSecondsLeft % 60).padStart(2, '0')}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setRestSecondsLeft((s) => Math.max(5, s - 15))}
                        className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tabular text-[11px] cursor-pointer"
                      >
                        -15s
                      </button>
                      <button
                        type="button"
                        onClick={() => setRestSecondsLeft((s) => s + 15)}
                        className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tabular text-[11px] cursor-pointer"
                      >
                        +15s
                      </button>
                      <button
                        type="button"
                        onClick={() => setRestSecondsLeft(0)}
                        className="h-8 px-3 rounded-lg bg-[var(--accent-bg)] text-[var(--accent-fg)] text-[11px] font-semibold cursor-pointer"
                      >
                        Skip
                      </button>
                    </div>
                  </motion.div>
                )}
            </AnimatePresence>
          </>
        )}
      </div>
    </div>
  );
}
