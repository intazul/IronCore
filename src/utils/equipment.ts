import {
  DailyVolumePreset,
  EquipmentConfig,
  EquipmentMode,
  Exercise,
  ExerciseCategory,
  HistoricalSession,
  MuscleGroup,
  RoutineExerciseItem,
  SplitType,
  UserSettings,
  WeightUnit,
} from '../types/fitness';

const KG_TO_LB = 2.20462;

export function toDisplayWeight(kg: number, unit: WeightUnit): number {
  if (unit === 'kg') {
    return Math.round(kg * 4) / 4; // nearest 0.25 kg
  }
  const lb = kg * KG_TO_LB;
  return Math.round(lb * 2) / 2; // nearest 0.5 lb
}

export function fromDisplayWeight(val: number, unit: WeightUnit): number {
  if (unit === 'kg') return val;
  return Math.round((val / KG_TO_LB) * 100) / 100;
}

export function formatWeight(kg: number, unit: WeightUnit, includeUnit = true): string {
  const val = toDisplayWeight(kg, unit);
  const formatted = Number.isInteger(val) ? val.toString() : val.toFixed(1).replace(/\.0$/, '');
  return includeUnit ? `${formatted} ${unit}` : formatted;
}

export function calculateE1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return weightKg;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

export interface PlateLoadoutResult {
  achievableWeightKg: number;
  perSidePlatesKg: number[];
  isExact: boolean;
  barWeightKg: number;
}

/**
 * Calculates exact per-side barbell plate stack using ONLY the plates the user owns.
 */
export function calculatePlateLoadout(
  targetWeightKg: number,
  equipment: EquipmentConfig
): PlateLoadoutResult {
  const bar = equipment.barbellWeightKg || 20;
  if (targetWeightKg <= bar) {
    return {
      achievableWeightKg: bar,
      perSidePlatesKg: [],
      isExact: Math.abs(targetWeightKg - bar) < 0.1,
      barWeightKg: bar,
    };
  }

  const desiredPerSide = (targetWeightKg - bar) / 2;
  const availableSizes = Object.entries(equipment.platePairsKg)
    .filter(([, pairs]) => pairs > 0)
    .map(([weightStr, pairs]) => ({
      weight: parseFloat(weightStr),
      pairs,
    }))
    .sort((a, b) => b.weight - a.weight);

  const perSidePlatesKg: number[] = [];
  let remaining = desiredPerSide + 0.001; // tiny float tolerance

  for (const plate of availableSizes) {
    let usedPairs = 0;
    while (usedPairs < plate.pairs && remaining >= plate.weight - 0.001) {
      perSidePlatesKg.push(plate.weight);
      remaining -= plate.weight;
      usedPairs += 1;
    }
  }

  const perSideSum = perSidePlatesKg.reduce((sum, p) => sum + p, 0);
  const achievableWeightKg = Math.round((bar + perSideSum * 2) * 100) / 100;
  const isExact = Math.abs(achievableWeightKg - targetWeightKg) <= 0.6;

  return {
    achievableWeightKg,
    perSidePlatesKg,
    isExact,
    barWeightKg: bar,
  };
}

/**
 * Finds the closest available dumbbell weight from the user's dumbbell rack.
 */
export function findClosestDumbbellKg(targetKg: number, availableDumbbellsKg: number[]): number {
  if (!availableDumbbellsKg.length) return 0;
  const sorted = [...availableDumbbellsKg].sort((a, b) => a - b);
  return sorted.reduce((prev, curr) =>
    Math.abs(curr - targetKg) < Math.abs(prev - targetKg) ? curr : prev
  );
}

export const ALL_MUSCLE_GROUPS: MuscleGroup[] = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Forearms',
  'Core',
  'Glutes',
  'Quads',
  'Hamstrings',
  'Calves',
];

export const EXERCISE_CATEGORIES: ExerciseCategory[] = [
  'Compound',
  'Isolation',
  'Stretch',
  'Unilateral',
  'Power',
  'Stability',
];

const EXERCISE_CATEGORY_MAP: Record<string, ExerciseCategory> = {
  // Chest
  'barbell-bench-press': 'Compound',
  'barbell-incline-press': 'Compound',
  'incline-db-press': 'Compound',
  'db-chest-fly': 'Stretch',
  'tempo-push-up': 'Stability',
  'plate-crush-press': 'Compound',
  'plate-floor-press': 'Power',
  'plate-svend-incline': 'Isolation',
  'plate-around-world': 'Stretch',
  'plate-chest-fly': 'Stretch',
  // Back
  'barbell-bent-row': 'Compound',
  'single-arm-db-row': 'Unilateral',
  'barbell-pendlay-row': 'Power',
  'db-pullover': 'Stretch',
  'barbell-shrug': 'Isolation',
  'plate-bent-row': 'Compound',
  'plate-pullover': 'Stretch',
  'plate-seal-row': 'Stability',
  'plate-shrug': 'Isolation',
  // Shoulders
  'barbell-military-press': 'Compound',
  'seated-db-overhead-press': 'Compound',
  'db-arnold-press': 'Compound',
  'db-lateral-raise': 'Isolation',
  'db-rear-delt-fly': 'Isolation',
  'plate-overhead-press': 'Compound',
  'plate-front-raise': 'Isolation',
  'plate-halo': 'Stability',
  'plate-bus-driver': 'Stability',
  'plate-upright-row': 'Power',
  // Biceps
  'barbell-curl': 'Compound',
  'alternating-db-curl': 'Unilateral',
  'db-hammer-curl': 'Power',
  'db-concentration-curl': 'Isolation',
  'plate-hammer-curl': 'Compound',
  'plate-pinch-curl': 'Compound',
  'plate-drag-curl': 'Stretch',
  // Triceps
  'db-skull-crusher': 'Stretch',
  'barbell-skull-crusher': 'Compound',
  'db-overhead-tricep-ext': 'Stretch',
  'plate-overhead-tricep': 'Stretch',
  'plate-close-press': 'Compound',
  'plate-tricep-kickback': 'Isolation',
  // Forearms
  'db-farmers-carry': 'Power',
  'db-wrist-curl': 'Isolation',
  'barbell-reverse-wrist-curl': 'Isolation',
  'plate-forearm-pinch-curl': 'Isolation',
  'plate-reverse-wrist-ext': 'Isolation',
  'plate-pinch-hold': 'Stability',
  // Quads
  'barbell-back-squat': 'Compound',
  'barbell-front-squat': 'Compound',
  'db-goblet-squat': 'Compound',
  'db-bulgarian-split-squat': 'Unilateral',
  'db-walking-lunge': 'Unilateral',
  'plate-goblet-squat': 'Compound',
  'plate-overhead-lunge': 'Stability',
  'plate-split-squat': 'Unilateral',
  // Hamstrings
  'barbell-rdl': 'Stretch',
  'conventional-deadlift': 'Power',
  'db-stiff-leg-deadlift': 'Stretch',
  'plate-rdl': 'Stretch',
  'plate-good-morning': 'Stretch',
  'plate-single-leg-rdl': 'Unilateral',
  // Glutes
  'barbell-hip-thrust': 'Compound',
  'db-sumo-glute-squat': 'Compound',
  'db-curtsy-lunge': 'Unilateral',
  'plate-weighted-bridge': 'Stability',
  'plate-sumo-squat': 'Stretch',
  'plate-curtsy-lunge': 'Unilateral',
  // Core
  'hanging-hollow-hold': 'Stability',
  'db-russian-twist': 'Isolation',
  'db-woodchopper': 'Power',
  'plate-russian-twist': 'Isolation',
  'plate-overhead-march': 'Stability',
  'plate-weighted-situp': 'Compound',
  'plate-woodchopper': 'Power',
  // Calves
  'standing-barbell-calf-raise': 'Compound',
  'db-standing-calf-raise': 'Unilateral',
  'plate-calf-raise': 'Compound',
  'plate-seated-calf-raise': 'Isolation',
};

export function getExerciseCategory(ex: Exercise): ExerciseCategory {
  if (ex.exerciseCategory) return ex.exerciseCategory;
  if (EXERCISE_CATEGORY_MAP[ex.id]) return EXERCISE_CATEGORY_MAP[ex.id];
  if (ex.motionPattern === 'core_plank') return 'Stability';
  if (ex.motionPattern === 'lateral_raise' || ex.motionPattern === 'calf_raise') return 'Isolation';
  if (ex.motionPattern === 'hinge') return 'Stretch';
  return 'Compound';
}

export const GOLDEN_BEST_OVERALL_BY_MUSCLE: Record<MuscleGroup, string> = {
  Chest: 'barbell-bench-press',
  Back: 'barbell-bent-row',
  Shoulders: 'seated-db-overhead-press',
  Biceps: 'barbell-curl',
  Triceps: 'db-skull-crusher',
  Forearms: 'db-farmers-carry',
  Quads: 'barbell-back-squat',
  Hamstrings: 'barbell-rdl',
  Glutes: 'barbell-hip-thrust',
  Core: 'db-weighted-situp',
  Calves: 'standing-barbell-calf-raise',
};

export const GOLDEN_BEST_PLATE_BY_MUSCLE: Record<MuscleGroup, string> = {
  Chest: 'plate-crush-press',
  Back: 'plate-bent-row',
  Shoulders: 'plate-overhead-press',
  Biceps: 'plate-pinch-curl',
  Triceps: 'plate-overhead-tricep',
  Forearms: 'plate-forearm-pinch-curl',
  Quads: 'plate-goblet-squat',
  Hamstrings: 'plate-rdl',
  Glutes: 'plate-hip-thrust',
  Core: 'plate-weighted-situp',
  Calves: 'plate-calf-raise',
};

const GOLDEN_REASON_MAP: Record<string, string> = {
  'barbell-bench-press': 'Highest bilateral pectoral load & progressive overload ceiling',
  'plate-crush-press': 'Maximum sternal pectoral fiber recruitment with zero bench needed',
  'barbell-bent-row': 'Unmatched overall lat, rhomboid & mid-trap thickness builder',
  'plate-bent-row': 'Cleanest heavy plate pull for full lat & mid-back density',
  'seated-db-overhead-press': 'Optimal scapular-plane deltoid mass without lower-back drift',
  'plate-overhead-press': 'Balanced bilateral overhead drive for front & lateral delts',
  'barbell-curl': 'Highest total mechanical tension across both biceps heads',
  'plate-pinch-curl': 'Dual biceps peak overload + crushing forearm grip stimulus',
  'db-skull-crusher': 'Deepest long-head stretch + heavy medial triceps resistance',
  'plate-overhead-tricep': 'Maximum long-head triceps stretch under constant plate tension',
  'db-farmers-carry': 'Total forearm flexor endurance, brachioradialis & grip strength',
  'plate-forearm-pinch-curl': 'Targets wrist flexors & thumb-pinch strength simultaneously',
  'barbell-back-squat': 'King of full-range quad hypertrophy and lower-body force output',
  'plate-goblet-squat': 'Counterbalanced upright depth for maximum quad knee flexion',
  'barbell-rdl': 'Gold-standard eccentric hamstring hypertrophy & hip hinge loading',
  'plate-rdl': 'Strict hip-hinge tension through the full hamstring length',
  'barbell-hip-thrust': 'Peak horizontal glute lockout tension with heavy load scaling',
  'plate-hip-thrust': 'Highest peak glute contraction possible with a single plate',
  'db-weighted-situp': 'Heavy progressive spinal flexion resistance for deep abs',
  'plate-weighted-situp': 'Continuous overhead lever load across upper & lower abs',
  'standing-barbell-calf-raise': 'Maximum straight-knee gastrocnemius stretch & peak load',
  'plate-calf-raise': 'Full-ROM deficit heel drop + 2s peak plantarflexion squeeze',
};

export function isGoldenBestExercise(ex: Exercise, mode: EquipmentMode): boolean {
  if (mode === 'plate') {
    if (ex.isBestPlate) return true;
    return GOLDEN_BEST_PLATE_BY_MUSCLE[ex.muscleGroup] === ex.id;
  }
  if (ex.isBest) return true;
  return GOLDEN_BEST_OVERALL_BY_MUSCLE[ex.muscleGroup] === ex.id;
}

export function getGoldenReason(ex: Exercise): string {
  return ex.bestReason || GOLDEN_REASON_MAP[ex.id] || 'Top mechanical tension & EMG stimulus for this muscle';
}

export function getGoldenExerciseForMuscle(
  muscle: MuscleGroup,
  mode: EquipmentMode,
  exercises: Exercise[]
): Exercise | undefined {
  const targetId =
    mode === 'plate'
      ? GOLDEN_BEST_PLATE_BY_MUSCLE[muscle]
      : GOLDEN_BEST_OVERALL_BY_MUSCLE[muscle];
  return (
    exercises.find((e) => e.id === targetId) ||
    exercises.find((e) => e.muscleGroup === muscle && isGoldenBestExercise(e, mode)) ||
    exercises.find((e) => e.muscleGroup === muscle)
  );
}

export function getSetsCountForPreset(
  defaultSets: number,
  preset?: DailyVolumePreset
): number {
  if (preset === 'express') return 2;
  if (preset === 'balanced') return 3;
  if (preset === 'volume') return 4;
  return Math.min(4, Math.max(2, defaultSets));
}

export interface SplitDayBlueprint {
  title: string;
  exerciseIds: string[];
}

const SPLIT_BLUEPRINTS: Record<SplitType, SplitDayBlueprint[]> = {
  push_pull_legs: [
    {
      title: 'All 11 Muscles — Compound Drive',
      exerciseIds: [
        'barbell-bench-press',
        'barbell-bent-row',
        'seated-db-overhead-press',
        'barbell-curl',
        'db-skull-crusher',
        'db-farmers-carry',
        'db-weighted-situp',
        'barbell-hip-thrust',
        'barbell-back-squat',
        'barbell-rdl',
        'standing-barbell-calf-raise',
      ],
    },
    {
      title: 'All 11 Muscles — Angle & Unilateral',
      exerciseIds: [
        'incline-db-press',
        'single-arm-db-row',
        'db-arnold-press',
        'alternating-db-curl',
        'db-single-arm-overhead-ext',
        'db-wrist-curl',
        'db-woodchopper',
        'db-curtsy-lunge',
        'db-bulgarian-split-squat',
        'db-single-leg-rdl',
        'db-standing-calf-raise',
      ],
    },
    {
      title: 'All 11 Muscles — Deep Stretch & Peak',
      exerciseIds: [
        'db-chest-fly',
        'db-pullover',
        'db-lateral-raise',
        'db-incline-stretch-curl',
        'db-overhead-tricep-ext',
        'db-reverse-wrist-curl',
        'db-overhead-march',
        'db-sumo-glute-squat',
        'db-goblet-squat',
        'barbell-good-morning',
        'db-seated-calf-raise',
      ],
    },
  ],
  upper_lower: [
    {
      title: 'All 11 Muscles — Strength Emphasis',
      exerciseIds: [
        'barbell-bench-press',
        'barbell-bent-row',
        'barbell-military-press',
        'barbell-curl',
        'barbell-close-grip-bench',
        'barbell-wrist-curl',
        'hanging-hollow-hold',
        'barbell-hip-thrust',
        'barbell-back-squat',
        'conventional-deadlift',
        'barbell-seated-calf-raise',
      ],
    },
    {
      title: 'All 11 Muscles — Hypertrophy Mix',
      exerciseIds: [
        'db-floor-press',
        'db-chest-supported-row',
        'db-rear-delt-fly',
        'db-hammer-curl',
        'db-tricep-kickback',
        'db-farmers-carry',
        'db-russian-twist',
        'db-hip-thrust',
        'barbell-front-squat',
        'db-stiff-leg-deadlift',
        'db-two-leg-deficit-calf',
      ],
    },
  ],
  full_body: [
    {
      title: 'All 11 Muscles — Compound Foundations',
      exerciseIds: [
        'barbell-bench-press',
        'barbell-bent-row',
        'seated-db-overhead-press',
        'barbell-curl',
        'db-skull-crusher',
        'db-farmers-carry',
        'db-weighted-situp',
        'barbell-hip-thrust',
        'barbell-back-squat',
        'barbell-rdl',
        'standing-barbell-calf-raise',
      ],
    },
    {
      title: 'All 11 Muscles — Athletic Variation',
      exerciseIds: [
        'db-single-arm-press',
        'barbell-pendlay-row',
        'db-lateral-raise',
        'db-concentration-curl',
        'barbell-skull-crusher',
        'barbell-behind-back-curl',
        'db-woodchopper',
        'db-bulgarian-glute-squat',
        'barbell-walking-lunge',
        'db-single-leg-rdl',
        'db-standing-calf-raise',
      ],
    },
  ],
};

// Map barbell exercises to dumbbell or bodyweight fallbacks when barbell/plates are unavailable
const EQUIPMENT_FALLBACK_MAP: Record<string, { dumbbell: string; bodyweight: string }> = {
  'barbell-bench-press': { dumbbell: 'incline-db-press', bodyweight: 'tempo-push-up' },
  'barbell-bent-row': { dumbbell: 'single-arm-db-row', bodyweight: 'wide-squeeze-pushup' },
  'barbell-pendlay-row': { dumbbell: 'db-chest-supported-row', bodyweight: 'wide-squeeze-pushup' },
  'barbell-back-squat': { dumbbell: 'db-goblet-squat', bodyweight: 'bw-bulgarian-split-squat' },
  'barbell-front-squat': { dumbbell: 'db-goblet-squat', bodyweight: 'bw-bulgarian-split-squat' },
  'barbell-walking-lunge': { dumbbell: 'db-walking-lunge', bodyweight: 'bw-bulgarian-split-squat' },
  'barbell-rdl': { dumbbell: 'db-stiff-leg-deadlift', bodyweight: 'bw-hamstring-bridge' },
  'barbell-good-morning': { dumbbell: 'db-single-leg-rdl', bodyweight: 'bw-hamstring-bridge' },
  'conventional-deadlift': { dumbbell: 'db-stiff-leg-deadlift', bodyweight: 'bw-hamstring-bridge' },
  'barbell-hip-thrust': { dumbbell: 'db-hip-thrust', bodyweight: 'bw-hamstring-bridge' },
  'barbell-military-press': { dumbbell: 'seated-db-overhead-press', bodyweight: 'tempo-push-up' },
  'barbell-curl': { dumbbell: 'alternating-db-curl', bodyweight: 'hanging-hollow-hold' },
  'barbell-close-grip-bench': { dumbbell: 'db-skull-crusher', bodyweight: 'diamond-tempo-pushup' },
  'barbell-skull-crusher': { dumbbell: 'db-skull-crusher', bodyweight: 'diamond-tempo-pushup' },
  'barbell-wrist-curl': { dumbbell: 'db-wrist-curl', bodyweight: 'hanging-hollow-hold' },
  'barbell-behind-back-curl': { dumbbell: 'db-farmers-carry', bodyweight: 'hanging-hollow-hold' },
  'standing-barbell-calf-raise': { dumbbell: 'db-standing-calf-raise', bodyweight: 'bw-single-leg-calf' },
  'barbell-seated-calf-raise': { dumbbell: 'db-seated-calf-raise', bodyweight: 'bw-single-leg-calf' },
};

export function getSplitDays(splitType: SplitType): SplitDayBlueprint[] {
  return SPLIT_BLUEPRINTS[splitType];
}

export function parseBaseReps(defaultReps: string): number {
  const num = parseInt(defaultReps.split('-')[0], 10);
  return Number.isFinite(num) && num > 0 ? num : 10;
}

export function getTargetRepsWithBonus(defaultReps: string, dailyBonus = 0): number {
  return parseBaseReps(defaultReps) + Math.max(0, dailyBonus);
}

export function getWeekdayIndex(isoDate: string): number {
  const dateObj = new Date(`${isoDate}T00:00:00`);
  return Number.isNaN(dateObj.getTime()) ? 1 : dateObj.getDay();
}

/**
 * Generates a personalized routine targeting all 11 muscle groups while honoring
 * the user's owned barbell, plates, dumbbells, and daily volume preset.
 */
export function generatePersonalizedRoutine(
  splitType: SplitType,
  dayIndex: number,
  equipment: EquipmentConfig,
  allExercises: Exercise[],
  repBonusByExercise: Record<string, number> = {},
  dailyVolumePreset?: DailyVolumePreset
): { focusTitle: string; items: RoutineExerciseItem[] } {
  const days = SPLIT_BLUEPRINTS[splitType];
  const safeDayIndex = Math.abs(dayIndex) % days.length;
  const blueprint = days[safeDayIndex];
  const exerciseById = new Map(allExercises.map((e) => [e.id, e]));

  const hasPlates = Object.values(equipment.platePairsKg).some((p) => p > 0);
  const canUseBarbell = equipment.hasBarbell;
  const hasDumbbells = equipment.availableDumbbellsKg.length > 0;

  const chosenIds = new Set<string>();
  const items: RoutineExerciseItem[] = [];

  for (const rawId of blueprint.exerciseIds) {
    let candidate = exerciseById.get(rawId);
    if (!candidate) continue;

    // Adapt if barbell isn't available
    if (candidate.equipmentType === 'barbell' && (!canUseBarbell || !hasPlates)) {
      const fb = EQUIPMENT_FALLBACK_MAP[candidate.id];
      if (fb) {
        const nextId = hasDumbbells ? fb.dumbbell : fb.bodyweight;
        candidate = exerciseById.get(nextId) || candidate;
      }
    }

    // Adapt if dumbbell isn't available
    if (candidate.equipmentType === 'dumbbell' && !hasDumbbells) {
      if (canUseBarbell && candidate.muscleGroup === 'Shoulders') {
        candidate = exerciseById.get('barbell-military-press') || candidate;
      } else if (canUseBarbell && candidate.muscleGroup === 'Biceps') {
        candidate = exerciseById.get('barbell-curl') || candidate;
      } else if (hasPlates) {
        candidate =
          allExercises.find(
            (e) => e.muscleGroup === candidate!.muscleGroup && e.equipmentType === 'plate'
          ) || candidate;
      } else {
        candidate = exerciseById.get('tempo-push-up') || candidate;
      }
    }

    if (chosenIds.has(candidate.id)) continue;
    chosenIds.add(candidate.id);

    let prescribedWeightKg = candidate.defaultTargetWeightKg;
    let targetReps = candidate.defaultReps;

    if (candidate.equipmentType === 'barbell') {
      const loadout = calculatePlateLoadout(candidate.defaultTargetWeightKg, equipment);
      prescribedWeightKg = loadout.achievableWeightKg;
    } else if (candidate.equipmentType === 'dumbbell') {
      const matchedDb = findClosestDumbbellKg(
        candidate.defaultTargetWeightKg,
        equipment.availableDumbbellsKg
      );
      prescribedWeightKg = matchedDb;
      if (matchedDb > 0 && matchedDb < candidate.defaultTargetWeightKg * 0.7) {
        targetReps = '12-15';
      }
    } else if (candidate.equipmentType === 'plate') {
      prescribedWeightKg = candidate.defaultTargetWeightKg;
    } else {
      prescribedWeightKg = 0;
    }

    const repCount = getTargetRepsWithBonus(targetReps, repBonusByExercise[candidate.id] || 0);
    const setsCount = getSetsCountForPreset(candidate.defaultSets, dailyVolumePreset);

    const sets = Array.from({ length: setsCount }, (_, idx) => ({
      id: `${candidate.id}-set-${idx + 1}-${Date.now()}`,
      weightKg: prescribedWeightKg,
      reps: repCount,
      rpe: 8,
      completed: false,
    }));

    items.push({
      id: `routine-${candidate.id}-${idxRandom()}`,
      exerciseId: candidate.id,
      prescribedWeightKg,
      targetReps: String(repCount),
      sets,
    });
  }

  return {
    focusTitle: blueprint.title,
    items,
  };
}

/**
 * Generates a mode-specific routine for Plates Only Mode, Dumbbells + Barbells Mode, or All Mode.
 * When muscleFilter === 'All' (or includes all 11 muscle groups), picks 1 exercise for EVERY muscle group
 * rotated deterministically by dayOffset so everyday targets all 11 muscles with fresh variations.
 */
export function generateModeRoutine(
  mode: EquipmentMode,
  muscleFilter: 'All' | MuscleGroup | MuscleGroup[],
  settings: UserSettings,
  allExercises: Exercise[],
  repBonusByExercise: Record<string, number> = {},
  customTitle?: string,
  dayOffset = 0
): { focusTitle: string; items: RoutineExerciseItem[] } {
  const isAllMuscles =
    muscleFilter === 'All' ||
    (Array.isArray(muscleFilter) && muscleFilter.length >= ALL_MUSCLE_GROUPS.length);

  if (mode === 'all' && isAllMuscles && !customTitle) {
    return generatePersonalizedRoutine(
      settings.splitType,
      dayOffset,
      settings.equipment,
      allExercises,
      repBonusByExercise,
      settings.dailyVolumePreset
    );
  }

  const targetMuscles = Array.isArray(muscleFilter)
    ? new Set<MuscleGroup>(muscleFilter)
    : muscleFilter === 'All'
      ? null
      : new Set<MuscleGroup>([muscleFilter]);

  const pool = allExercises.filter((ex) => {
    if (mode === 'plate' && ex.equipmentType !== 'plate') return false;
    if (
      mode === 'dumbbell_barbell' &&
      ex.equipmentType !== 'dumbbell' &&
      ex.equipmentType !== 'barbell'
    ) {
      return false;
    }
    if (targetMuscles && !targetMuscles.has(ex.muscleGroup)) return false;
    return true;
  });

  // Group by muscle in canonical anatomical order
  let selectedExercises: Exercise[] = [];
  const safeOffset = Math.abs(dayOffset);

  if (isAllMuscles) {
    // Everyday targets all 11 muscles, rotating exercise type per muscle by dayOffset
    for (const muscle of ALL_MUSCLE_GROUPS) {
      const candidates = pool.filter((ex) => ex.muscleGroup === muscle);
      if (candidates.length === 0) continue;
      // Sort Golden Best first so day 0 starts with the Golden Best, then rotates across categories
      const sorted = [...candidates].sort((a, b) => {
        const aBest = isGoldenBestExercise(a, mode) ? 0 : 1;
        const bBest = isGoldenBestExercise(b, mode) ? 0 : 1;
        return aBest - bBest;
      });
      const picked = sorted[safeOffset % sorted.length];
      if (picked) selectedExercises.push(picked);
    }
  } else if (Array.isArray(muscleFilter)) {
    for (const muscle of muscleFilter) {
      const candidates = pool.filter((ex) => ex.muscleGroup === muscle);
      if (candidates.length === 0) continue;
      const startIdx = safeOffset % candidates.length;
      const ordered = [...candidates.slice(startIdx), ...candidates.slice(0, startIdx)];
      selectedExercises.push(...ordered.slice(0, 2));
    }
  } else {
    // Single muscle focus: put Golden Best first, then include all diverse movement types
    selectedExercises = [...pool].sort((a, b) => {
      const aBest = isGoldenBestExercise(a, mode) ? 0 : 1;
      const bBest = isGoldenBestExercise(b, mode) ? 0 : 1;
      return aBest - bBest;
    });
  }

  const chosenPlateKg = settings.selectedPlateWeightKg || 10;
  const chosenDumbbellKg = settings.selectedDumbbellWeightKg || 15;

  const items: RoutineExerciseItem[] = selectedExercises.map((ex) => {
    let prescribedWeightKg = ex.defaultTargetWeightKg;

    if (ex.equipmentType === 'plate') {
      prescribedWeightKg = chosenPlateKg;
    } else if (ex.equipmentType === 'dumbbell') {
      prescribedWeightKg =
        mode === 'dumbbell_barbell'
          ? chosenDumbbellKg
          : findClosestDumbbellKg(
              ex.defaultTargetWeightKg,
              settings.equipment.availableDumbbellsKg
            );
    } else if (ex.equipmentType === 'barbell') {
      prescribedWeightKg = calculatePlateLoadout(
        ex.defaultTargetWeightKg,
        settings.equipment
      ).achievableWeightKg;
    } else {
      prescribedWeightKg = 0;
    }

    const repCount = getTargetRepsWithBonus(ex.defaultReps, repBonusByExercise[ex.id] || 0);
    const setsCount = getSetsCountForPreset(ex.defaultSets, settings.dailyVolumePreset);
    const sets = Array.from({ length: setsCount }, (_, idx) => ({
      id: `${ex.id}-set-${idx + 1}-${Date.now()}`,
      weightKg: prescribedWeightKg,
      reps: repCount,
      rpe: 8,
      completed: false,
    }));

    return {
      id: `routine-${ex.id}-${idxRandom()}`,
      exerciseId: ex.id,
      prescribedWeightKg,
      targetReps: String(repCount),
      sets,
    };
  });

  const modeLabel =
    mode === 'plate'
      ? 'Plates Only'
      : mode === 'dumbbell_barbell'
        ? 'Dumbbells + Barbells'
        : 'Full Equipment';

  const focusTitle = customTitle
    ? `${modeLabel} — ${customTitle}`
    : isAllMuscles
      ? `${modeLabel} — All 11 Muscles`
      : Array.isArray(muscleFilter)
        ? `${modeLabel} — ${muscleFilter.join(' & ')}`
        : `${modeLabel} — ${muscleFilter}`;

  return { focusTitle, items };
}

function idxRandom(): string {
  return Math.random().toString(36).slice(2, 7);
}

/**
 * Reorders routine items so barbell lifts requiring similar loads sit adjacent,
 * minimizing plate swaps during the workout.
 */
export function optimizeBarbellOrder(
  items: RoutineExerciseItem[],
  exercises: Exercise[]
): RoutineExerciseItem[] {
  const exMap = new Map(exercises.map((e) => [e.id, e]));
  const barbellItems = items
    .filter((i) => exMap.get(i.exerciseId)?.equipmentType === 'barbell')
    .sort((a, b) => a.prescribedWeightKg - b.prescribedWeightKg);
  const otherItems = items.filter(
    (i) => exMap.get(i.exerciseId)?.equipmentType !== 'barbell'
  );
  return [...barbellItems, ...otherItems];
}

/**
 * Computes the user's historical peak e1RM and progressive overload target for an exercise.
 */
export function getProgressiveTarget(
  exerciseId: string,
  history: { exercises: { exerciseId: string; estimated1RMKg: number; topWeightKg: number }[] }[]
): { bestE1rmKg: number; bestWeightKg: number; nextTargetWeightKg: number } {
  let bestE1rmKg = 0;
  let bestWeightKg = 0;
  history.forEach((s) => {
    s.exercises.forEach((ex) => {
      if (ex.exerciseId === exerciseId) {
        if (ex.estimated1RMKg > bestE1rmKg) bestE1rmKg = ex.estimated1RMKg;
        if (ex.topWeightKg > bestWeightKg) bestWeightKg = ex.topWeightKg;
      }
    });
  });
  return {
    bestE1rmKg,
    bestWeightKg,
    nextTargetWeightKg: bestWeightKg > 0 ? bestWeightKg + 2.5 : 0,
  };
}

/**
 * Dynamically adjusts carb/calorie targets on training days and adds sweat-loss hydration.
 */
export function computeDynamicNutritionTargets(
  base: { calories: number; protein: number; carbs: number; fat: number; waterMl: number },
  options: { carbCyclingEnabled: boolean; isTrainingDay: boolean; completedSets: number; recoveryMode: boolean }
) {
  let calories = base.calories;
  let carbs = base.carbs;

  if (options.carbCyclingEnabled) {
    if (options.isTrainingDay && !options.recoveryMode) {
      const bonusCarbs = Math.round(base.carbs * 0.15);
      carbs += bonusCarbs;
      calories += bonusCarbs * 4;
    } else if (options.recoveryMode) {
      const trimCarbs = Math.round(base.carbs * 0.12);
      carbs = Math.max(50, carbs - trimCarbs);
      calories = Math.max(1200, calories - trimCarbs * 4);
    }
  }

  // Sweat-loss hydration: +150 ml per 4 completed sets
  const sweatBonusMl = Math.floor(options.completedSets / 4) * 150;
  const waterMl = base.waterMl + sweatBonusMl;

  return {
    calories,
    protein: base.protein,
    carbs,
    fat: base.fat,
    waterMl,
    sweatBonusMl,
  };
}

export const ANATOMICAL_REGIONS: { label: string; muscles: MuscleGroup[] }[] = [
  { label: 'Upper Push', muscles: ['Chest', 'Shoulders', 'Triceps'] },
  { label: 'Upper Pull & Arms', muscles: ['Back', 'Biceps', 'Forearms'] },
  { label: 'Trunk', muscles: ['Core'] },
  { label: 'Lower Body', muscles: ['Glutes', 'Quads', 'Hamstrings', 'Calves'] },
];

export const MUSCLE_ANATOMY_LABELS: Record<MuscleGroup, string> = {
  Chest: 'Pectoralis Major & Clavicular Fibers',
  Back: 'Latissimus Dorsi, Traps & Rhomboids',
  Shoulders: 'Anterior, Lateral & Posterior Deltoids',
  Biceps: 'Biceps Brachii & Brachialis',
  Triceps: 'Long, Lateral & Medial Triceps Heads',
  Forearms: 'Brachioradialis & Forearm Flexors',
  Core: 'Rectus Abdominis & Obliques',
  Glutes: 'Gluteus Maximus & Glute Medius',
  Quads: 'Vastus Lateralis, Medialis & Rectus Femoris',
  Hamstrings: 'Biceps Femoris & Semitendinosus',
  Calves: 'Gastrocnemius & Soleus',
};

export function getExerciseTargetedArea(ex: Exercise): string {
  if (ex.targetedArea) return ex.targetedArea;
  return `${ex.muscleGroup} · ${ex.secondaryMuscles.slice(0, 2).join(', ')}`;
}

/**
 * Estimates per-muscle recovery readiness (0..100%) based on days since last heavy stimulus
 * and sets completed today.
 */
export function computeMuscleReadiness(
  history: { date: string; exercises: { muscleGroup: string; volumeKg: number }[] }[],
  todayWorkoutSetsByMuscle: Record<string, number> = {}
): Record<string, number> {
  const todayMs = new Date().setHours(0, 0, 0, 0);
  const lastTrainedDaysAgo: Record<string, number> = {};

  history.forEach((s) => {
    const dMs = new Date(`${s.date}T00:00:00`).getTime();
    const daysAgo = Math.max(0, Math.round((todayMs - dMs) / 86400000));
    s.exercises.forEach((ex) => {
      const normalized =
        ex.muscleGroup === 'Hamstrings & Glutes' ? 'Hamstrings' : ex.muscleGroup;
      const prev = lastTrainedDaysAgo[normalized];
      if (prev === undefined || daysAgo < prev) {
        lastTrainedDaysAgo[normalized] = daysAgo;
      }
    });
  });

  const readiness: Record<string, number> = {};
  ALL_MUSCLE_GROUPS.forEach((m) => {
    const todaySets = todayWorkoutSetsByMuscle[m] || 0;
    const days = lastTrainedDaysAgo[m];
    let score = 98;
    if (days === 0) score = 55;
    else if (days === 1) score = 68;
    else if (days === 2) score = 86;
    else if (days === 3) score = 95;
    else if (days !== undefined && days >= 4) score = 100;

    if (todaySets > 0) {
      score = Math.max(35, score - todaySets * 8);
    }
    readiness[m] = score;
  });

  return readiness;
}

/**
 * Seeds mild daily muscle growth levels (0.12..0.34) from recent training history.
 */
export function computeInitialMuscleGrowth(
  history: HistoricalSession[]
): Record<MuscleGroup, number> {
  const counts: Record<MuscleGroup, number> = {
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

  history.forEach((session) => {
    const uniqueMusclesInDay = new Set(
      session.exercises.map((e) =>
        (e.muscleGroup as string) === 'Hamstrings & Glutes'
          ? ('Hamstrings' as MuscleGroup)
          : e.muscleGroup
      )
    );
    uniqueMusclesInDay.forEach((m) => {
      counts[m] = (counts[m] || 0) + 1;
    });
  });

  const result = {} as Record<MuscleGroup, number>;
  ALL_MUSCLE_GROUPS.forEach((m) => {
    result[m] = Math.min(0.34, Math.round((0.12 + (counts[m] || 0) * 0.05) * 100) / 100);
  });

  return result;
}

/**
 * Classifies an exercise's estimated 1RM relative to user bodyweight.
 */
export function getStrengthRank(
  e1rmKg: number,
  bodyweightKg: number,
  equipmentType: string
): { tier: string; ratio: number } {
  if (e1rmKg <= 0 || bodyweightKg <= 0 || equipmentType === 'bodyweight') {
    return { tier: 'Baseline', ratio: 0 };
  }
  const ratio = Math.round((e1rmKg / bodyweightKg) * 100) / 100;
  if (equipmentType === 'dumbbell' || equipmentType === 'plate') {
    if (ratio >= 0.5) return { tier: 'Elite', ratio };
    if (ratio >= 0.35) return { tier: 'Advanced', ratio };
    if (ratio >= 0.22) return { tier: 'Intermediate', ratio };
    return { tier: 'Novice', ratio };
  }
  if (ratio >= 1.85) return { tier: 'Elite', ratio };
  if (ratio >= 1.35) return { tier: 'Advanced', ratio };
  if (ratio >= 0.9) return { tier: 'Intermediate', ratio };
  return { tier: 'Novice', ratio };
}

export interface ScheduledDayPlan {
  weekdayIndex: number; // 0 = Sun .. 6 = Sat
  shortLabel: string;
  focusTitle: string;
  muscles: MuscleGroup[];
  preferredCategory?: ExerciseCategory;
  isRecovery?: boolean;
}

const WEEKLY_CALENDAR_SCHEDULE: Record<number, ScheduledDayPlan> = {
  1: {
    weekdayIndex: 1,
    shortLabel: 'All 11·Comp',
    focusTitle: 'All 11 Muscles — Compound Drive',
    muscles: ALL_MUSCLE_GROUPS,
    preferredCategory: 'Compound',
  },
  2: {
    weekdayIndex: 2,
    shortLabel: 'All 11·Uni',
    focusTitle: 'All 11 Muscles — Unilateral Control',
    muscles: ALL_MUSCLE_GROUPS,
    preferredCategory: 'Unilateral',
  },
  3: {
    weekdayIndex: 3,
    shortLabel: 'All 11·Str',
    focusTitle: 'All 11 Muscles — Deep Stretch',
    muscles: ALL_MUSCLE_GROUPS,
    preferredCategory: 'Stretch',
  },
  4: {
    weekdayIndex: 4,
    shortLabel: 'All 11·Pwr',
    focusTitle: 'All 11 Muscles — Power & Tempo',
    muscles: ALL_MUSCLE_GROUPS,
    preferredCategory: 'Power',
  },
  5: {
    weekdayIndex: 5,
    shortLabel: 'All 11·Iso',
    focusTitle: 'All 11 Muscles — Peak Isolation',
    muscles: ALL_MUSCLE_GROUPS,
    preferredCategory: 'Isolation',
  },
  6: {
    weekdayIndex: 6,
    shortLabel: 'All 11·Stb',
    focusTitle: 'All 11 Muscles — Stability & Grip',
    muscles: ALL_MUSCLE_GROUPS,
    preferredCategory: 'Stability',
  },
  0: {
    weekdayIndex: 0,
    shortLabel: 'All 11·Flw',
    focusTitle: 'All 11 Muscles — Active Recovery Flow',
    muscles: ALL_MUSCLE_GROUPS,
    preferredCategory: 'Stability',
    isRecovery: true,
  },
};

export function getScheduledDayPlan(isoDate: string): ScheduledDayPlan {
  const day = getWeekdayIndex(isoDate);
  return WEEKLY_CALENDAR_SCHEDULE[day] || WEEKLY_CALENDAR_SCHEDULE[1];
}
