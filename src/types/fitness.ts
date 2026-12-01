export type WeightUnit = 'kg' | 'lb';

export type ContrastTheme = 'obsidian' | 'paper';

export type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Biceps'
  | 'Triceps'
  | 'Forearms'
  | 'Core'
  | 'Glutes'
  | 'Quads'
  | 'Hamstrings'
  | 'Calves';

export type EquipmentType = 'barbell' | 'plate' | 'dumbbell' | 'bodyweight';

export type EquipmentMode = 'dumbbell_barbell' | 'plate' | 'all';

export type MotionPattern =
  | 'bench_press'
  | 'overhead_press'
  | 'bent_row'
  | 'squat'
  | 'hinge'
  | 'curl'
  | 'tricep_ext'
  | 'lateral_raise'
  | 'core_plank'
  | 'calf_raise';

export type DiagramPose =
  | 'incline_press'
  | 'flat_fly'
  | 'floor_press'
  | 'pushup'
  | 'plate_svend'
  | 'plate_around_world'
  | 'plate_chest_fly'
  | 'bent_row'
  | 'single_arm_row'
  | 'pendlay_row'
  | 'pullover'
  | 'plate_seal_row'
  | 'plate_shrug'
  | 'overhead_press'
  | 'seated_overhead_press'
  | 'arnold_press'
  | 'lateral_raise'
  | 'rear_delt_fly'
  | 'front_raise'
  | 'plate_halo'
  | 'plate_bus_driver'
  | 'plate_upright_row'
  | 'bicep_curl'
  | 'hammer_curl'
  | 'concentration_curl'
  | 'plate_pinch_curl'
  | 'plate_drag_curl'
  | 'skull_crusher'
  | 'overhead_tricep'
  | 'plate_close_press'
  | 'plate_tricep_kickback'
  | 'wrist_curl'
  | 'reverse_wrist_curl'
  | 'plate_pinch_hold'
  | 'farmers_carry'
  | 'back_squat'
  | 'front_squat'
  | 'goblet_squat'
  | 'split_squat'
  | 'bulgarian_split_squat'
  | 'lunge'
  | 'overhead_lunge'
  | 'sumo_squat'
  | 'curtsy_lunge'
  | 'rdl'
  | 'deadlift'
  | 'good_morning'
  | 'hip_thrust'
  | 'glute_bridge'
  | 'single_leg_rdl'
  | 'calf_raise'
  | 'single_calf_raise'
  | 'seated_calf_raise'
  | 'hollow_hold'
  | 'russian_twist'
  | 'overhead_march'
  | 'plate_situp'
  | 'woodchopper';

export type ExerciseCategory =
  | 'Compound'
  | 'Isolation'
  | 'Stretch'
  | 'Unilateral'
  | 'Power'
  | 'Stability';

export interface ExercisePositionCues {
  start: string;
  peak: string;
}

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  targetedArea?: string;
  secondaryMuscles: string[];
  equipmentType: EquipmentType;
  exerciseCategory?: ExerciseCategory;
  isBest?: boolean;
  isBestPlate?: boolean;
  bestReason?: string;
  difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
  tempo: string;
  imageUrl: string;
  isDualPosePhoto?: boolean;
  diagramPose?: DiagramPose;
  motionPattern: MotionPattern;
  defaultTargetWeightKg: number;
  defaultReps: string;
  defaultSets: number;
  positionCues?: ExercisePositionCues;
  setupSteps: string[];
  executionSteps: string[];
  breathingCue: string;
  commonMistakes: string[];
}

export interface PlateInventoryItem {
  weight: number;
  pairs: number;
}

export interface EquipmentConfig {
  barbellWeightKg: number;
  hasBarbell: boolean;
  platePairsKg: Record<string, number>;
  availableDumbbellsKg: number[];
}

export type SplitType = 'push_pull_legs' | 'upper_lower' | 'full_body';

export type TrainingGoal = 'hypertrophy' | 'strength' | 'fat_loss' | 'athletic';

export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';

export interface NutritionTargets {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  waterMl: number;
}

export type DailyVolumePreset = 'express' | 'balanced' | 'volume';

export interface UserSettings {
  hasCompletedOnboarding: boolean;
  athleteName: string;
  heightCm: number;
  trainingGoal: TrainingGoal;
  experienceLevel: ExperienceLevel;
  unit: WeightUnit;
  theme: ContrastTheme;
  hapticsEnabled: boolean;
  soundEnabled: boolean;
  recoveryMode: boolean;
  carbCyclingEnabled: boolean;
  bodyweightKg: number;
  splitType: SplitType;
  equipmentMode: EquipmentMode;
  selectedPlateWeightKg: number;
  selectedDumbbellWeightKg: number;
  weeklySessionGoal: number;
  dailyVolumePreset?: DailyVolumePreset;
  defaultRestSeconds?: 45 | 60 | 90 | 120;
  equipment: EquipmentConfig;
  nutritionTargets: NutritionTargets;
}

export interface WorkoutSetLog {
  id: string;
  weightKg: number;
  reps: number;
  rpe: number;
  completed: boolean;
  isDropSet?: boolean;
}

export interface RoutineExerciseItem {
  id: string;
  exerciseId: string;
  prescribedWeightKg: number;
  targetReps: string;
  sets: WorkoutSetLog[];
  supersetGroup?: 'A' | 'B';
  notes?: string;
}

export interface DailyWorkout {
  date: string; // YYYY-MM-DD
  focusTitle: string;
  splitDayIndex: number;
  exercises: RoutineExerciseItem[];
  completedAt?: string;
}

export interface HistoricalSession {
  id: string;
  date: string; // YYYY-MM-DD
  focusTitle: string;
  durationMinutes: number;
  totalVolumeKg: number;
  setsCompleted: number;
  rpeAvg?: number;
  notes?: string;
  exercises: {
    exerciseId: string;
    exerciseName: string;
    muscleGroup: MuscleGroup;
    topWeightKg: number;
    topReps: number;
    estimated1RMKg: number;
    volumeKg: number;
    setsCompleted?: number;
    notes?: string;
  }[];
}

export type MealSlot = 'Breakfast' | 'Pre-Workout' | 'Post-Workout' | 'Dinner' | 'Snack';

export interface MealEntry {
  id: string;
  name: string;
  time: string;
  slot?: MealSlot;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
}

export interface DailyNutritionLog {
  date: string;
  meals: MealEntry[];
  waterMl: number;
  caffeineMg?: number;
  sleepHours?: number;
  readinessScore?: number; // 1..5
  supplementsTaken?: string[];
}
