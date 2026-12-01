import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Dumbbell,
  Flame,
  Minus,
  Plus,
  Sparkles,
  User,
} from 'lucide-react';
import {
  ContrastTheme,
  EquipmentMode,
  ExperienceLevel,
  SplitType,
  TrainingGoal,
  UserSettings,
  WeightUnit,
} from '../types/fitness';
import { formatWeight, fromDisplayWeight, toDisplayWeight } from '../utils/equipment';

interface OnboardingIntroProps {
  initialSettings: UserSettings;
  onComplete: (nextSettings: UserSettings) => void;
}

const STEP_TITLES = [
  'Athlete Identity',
  'Body & Experience',
  'Iron Equipment',
  'Program & Targets',
];

const GOALS: { id: TrainingGoal; label: string; sub: string }[] = [
  { id: 'hypertrophy', label: 'Muscle Hypertrophy', sub: 'Maximize lean muscle growth' },
  { id: 'strength', label: 'Strength & Power', sub: 'Heavier lifts & 1RM output' },
  { id: 'fat_loss', label: 'Lean & Conditioning', sub: 'High volume & calorie burn' },
  { id: 'athletic', label: 'Athletic Balance', sub: 'Balanced power & endurance' },
];

const EXPERIENCE_LEVELS: { id: ExperienceLevel; label: string; sub: string }[] = [
  { id: 'beginner', label: 'Beginner', sub: '0–1 year structured lifting' },
  { id: 'intermediate', label: 'Intermediate', sub: '1–3 years consistent training' },
  { id: 'advanced', label: 'Advanced', sub: '3+ years progressive overload' },
];

const PLATE_WEIGHTS_KG = [2.5, 5, 10, 15, 20, 25];
const DUMBBELL_WEIGHTS_KG = [5, 7.5, 10, 12.5, 15, 17.5, 20, 25, 30];

export function OnboardingIntro({ initialSettings, onComplete }: OnboardingIntroProps) {
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);

  const [athleteName, setAthleteName] = useState(
    initialSettings.athleteName === 'Athlete' ? '' : initialSettings.athleteName
  );
  const [trainingGoal, setTrainingGoal] = useState<TrainingGoal>(initialSettings.trainingGoal);
  const [unit, setUnit] = useState<WeightUnit>(initialSettings.unit);
  const [bodyweightKg, setBodyweightKg] = useState(initialSettings.bodyweightKg || 78);
  const [heightCm, setHeightCm] = useState(initialSettings.heightCm || 176);
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    initialSettings.experienceLevel
  );

  const [equipmentMode, setEquipmentMode] = useState<EquipmentMode>(
    initialSettings.equipmentMode
  );
  const [hasBarbell, setHasBarbell] = useState(initialSettings.equipment.hasBarbell);
  const [selectedPlateWeightKg, setSelectedPlateWeightKg] = useState(
    initialSettings.selectedPlateWeightKg || 10
  );
  const [selectedDumbbellWeightKg, setSelectedDumbbellWeightKg] = useState(
    initialSettings.selectedDumbbellWeightKg || 15
  );
  const [availableDumbbellsKg, setAvailableDumbbellsKg] = useState<number[]>(
    initialSettings.equipment.availableDumbbellsKg
  );

  const [splitType, setSplitType] = useState<SplitType>(initialSettings.splitType);
  const [weeklySessionGoal, setWeeklySessionGoal] = useState(
    initialSettings.weeklySessionGoal || 5
  );
  const [theme, setTheme] = useState<ContrastTheme>(initialSettings.theme);

  const computedTargets = useMemo(() => {
    const baseKcal = Math.round(bodyweightKg * 31);
    const goalOffset =
      trainingGoal === 'hypertrophy'
        ? 220
        : trainingGoal === 'strength'
          ? 280
          : trainingGoal === 'fat_loss'
            ? -360
            : 0;
    const calories = Math.max(1500, Math.round((baseKcal + goalOffset) / 10) * 10);
    const protein = Math.round(bodyweightKg * (trainingGoal === 'fat_loss' ? 2.3 : 2.1));
    const fat = Math.round((calories * 0.25) / 9);
    const carbs = Math.max(90, Math.round((calories - protein * 4 - fat * 9) / 4));
    const waterMl = Math.round((bodyweightKg * 40) / 100) * 100;
    return { calories, protein, carbs, fat, waterMl };
  }, [bodyweightKg, trainingGoal]);

  const toggleDumbbell = (wKg: number) => {
    setAvailableDumbbellsKg((prev) =>
      prev.includes(wKg)
        ? prev.length > 1
          ? prev.filter((x) => x !== wKg)
          : prev
        : [...prev, wKg].sort((a, b) => a - b)
    );
  };

  const goNext = () => {
    if (step < STEP_TITLES.length - 1) {
      setDirection(1);
      setStep((s) => s + 1);
    } else {
      const cleanName = athleteName.trim() || 'Athlete';
      onComplete({
        ...initialSettings,
        hasCompletedOnboarding: true,
        athleteName: cleanName,
        heightCm,
        trainingGoal,
        experienceLevel,
        unit,
        theme,
        bodyweightKg,
        splitType,
        equipmentMode,
        selectedPlateWeightKg,
        selectedDumbbellWeightKg,
        weeklySessionGoal,
        equipment: {
          ...initialSettings.equipment,
          hasBarbell: equipmentMode === 'plate' ? false : hasBarbell,
          availableDumbbellsKg,
        },
        nutritionTargets: computedTargets,
      });
    }
  };

  const goBack = () => {
    if (step > 0) {
      setDirection(-1);
      setStep((s) => s - 1);
    }
  };

  const displayWeight = toDisplayWeight(bodyweightKg, unit);

  return (
    <div
      className="min-h-[100dvh] w-full flex flex-col justify-between bg-[var(--bg-canvas)] text-[var(--text-primary)] px-5 py-6"
      style={{ backgroundImage: 'var(--bg-radial)' }}
    >
      {/* Top Wordmark + Progress Bar */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-lg font-bold tracking-[0.18em] text-[var(--text-primary)]">
            IRONCORE
          </span>
          <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
            Step {step + 1} / {STEP_TITLES.length}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {STEP_TITLES.map((_, idx) => (
            <div
              key={idx}
              className="h-1 rounded-full bg-[var(--bg-surface-subtle)] overflow-hidden"
            >
              <motion.div
                className="h-full bg-[var(--text-primary)]"
                initial={false}
                animate={{ width: idx <= step ? '100%' : '0%' }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Animated Step Content */}
      <div className="flex-1 flex flex-col justify-center py-5 overflow-hidden">
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={step}
            custom={direction}
            initial={{ opacity: 0, x: direction * 36 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -28 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-5"
          >
            {step === 0 && (
              <>
                <div className="space-y-1.5">
                  <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                    Welcome to IronCore
                  </h1>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Quick one-time setup to personalize your workouts, weights, and recovery targets.
                  </p>
                </div>

                <label className="block space-y-2">
                  <span className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" />
                    Your Name
                  </span>
                  <input
                    type="text"
                    value={athleteName}
                    onChange={(e) => setAthleteName(e.target.value)}
                    placeholder="Enter your name"
                    maxLength={28}
                    className="w-full h-12 px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
                  />
                </label>

                <div className="space-y-2">
                  <span className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5" />
                    Primary Training Goal
                  </span>
                  <div className="grid grid-cols-1 gap-2">
                    {GOALS.map((g) => {
                      const active = trainingGoal === g.id;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setTrainingGoal(g.id)}
                          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                            active
                              ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold">{g.label}</div>
                            <div
                              className={`text-[11px] truncate ${
                                active ? 'opacity-80' : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {g.sub}
                            </div>
                          </div>
                          {active && <Check className="w-4 h-4 shrink-0 stroke-[2.5]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <div className="space-y-1.5">
                  <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                    Body Metrics & Level
                  </h1>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Used once to calibrate starting working loads and calorie targets.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Preferred Unit
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                    {(['kg', 'lb'] as WeightUnit[]).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setUnit(u)}
                        className={`px-4 py-1.5 rounded-md font-mono-tabular text-xs font-semibold uppercase cursor-pointer transition-colors ${
                          unit === u
                            ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2">
                    <span className="text-[11px] text-[var(--text-muted)] block">
                      Bodyweight ({unit})
                    </span>
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setBodyweightKg((w) =>
                            Math.max(40, fromDisplayWeight(displayWeight - 1, unit))
                          )
                        }
                        className="w-8 h-8 rounded-lg border border-[var(--border-hairline)] flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono-tabular text-base font-semibold">
                        {displayWeight}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setBodyweightKg((w) =>
                            Math.min(200, fromDisplayWeight(displayWeight + 1, unit))
                          )
                        }
                        className="w-8 h-8 rounded-lg border border-[var(--border-hairline)] flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2">
                    <span className="text-[11px] text-[var(--text-muted)] block">
                      Height (cm)
                    </span>
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => setHeightCm((h) => Math.max(135, h - 1))}
                        className="w-8 h-8 rounded-lg border border-[var(--border-hairline)] flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono-tabular text-base font-semibold">{heightCm}</span>
                      <button
                        type="button"
                        onClick={() => setHeightCm((h) => Math.min(225, h + 1))}
                        className="w-8 h-8 rounded-lg border border-[var(--border-hairline)] flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Lifting Experience
                  </span>
                  <div className="space-y-2">
                    {EXPERIENCE_LEVELS.map((lvl) => {
                      const active = experienceLevel === lvl.id;
                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => setExperienceLevel(lvl.id)}
                          className={`w-full p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                            active
                              ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-semibold">{lvl.label}</div>
                            <div
                              className={`text-[11px] ${
                                active ? 'opacity-80' : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {lvl.sub}
                            </div>
                          </div>
                          {active && <Check className="w-4 h-4 stroke-[2.5]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <div className="space-y-1.5">
                  <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                    Select Your Equipment
                  </h1>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Choose Plates Only or Dumbbells + Barbells. You can adjust dumbbells anytime in Settings.
                  </p>
                </div>

                <div className="space-y-2">
                  {(
                    [
                      {
                        id: 'plate',
                        title: 'Plates Only Mode',
                        desc: 'Single-plate exercises targeting all 11 muscles',
                      },
                      {
                        id: 'dumbbell_barbell',
                        title: 'Dumbbells + Barbells',
                        desc: 'Full dumbbell & barbell strength movements',
                      },
                      {
                        id: 'all',
                        title: 'All Equipment',
                        desc: 'Combined plates, dumbbells, barbells & bodyweight',
                      },
                    ] as { id: EquipmentMode; title: string; desc: string }[]
                  ).map((opt) => {
                    const active = equipmentMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setEquipmentMode(opt.id)}
                        className={`w-full p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Dumbbell className="w-4 h-4 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{opt.title}</div>
                            <div
                              className={`text-[11px] truncate ${
                                active ? 'opacity-80' : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {opt.desc}
                            </div>
                          </div>
                        </div>
                        {active && <Check className="w-4 h-4 shrink-0 stroke-[2.5]" />}
                      </button>
                    );
                  })}
                </div>

                {equipmentMode === 'plate' ? (
                  <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2.5">
                    <span className="text-xs font-medium text-[var(--text-primary)] block">
                      Choose Your Plate Weight (One-Time)
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {PLATE_WEIGHTS_KG.map((wKg) => {
                        const active = Math.abs(selectedPlateWeightKg - wKg) < 0.2;
                        return (
                          <button
                            key={wKg}
                            type="button"
                            onClick={() => setSelectedPlateWeightKg(wKg)}
                            className={`h-10 rounded-lg border font-mono-tabular text-xs font-medium cursor-pointer transition-colors ${
                              active
                                ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {formatWeight(wKg, unit)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        Barbell Included?
                      </span>
                      <button
                        type="button"
                        onClick={() => setHasBarbell((b) => !b)}
                        className={`h-8 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                          hasBarbell
                            ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)]'
                            : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {hasBarbell ? 'Yes, Barbell' : 'Dumbbells Only'}
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[11px] text-[var(--text-muted)] block">
                        Select Available Dumbbells & Default Load
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {DUMBBELL_WEIGHTS_KG.map((wKg) => {
                          const owned = availableDumbbellsKg.includes(wKg);
                          const isDefault = Math.abs(selectedDumbbellWeightKg - wKg) < 0.2;
                          return (
                            <button
                              key={wKg}
                              type="button"
                              onClick={() => {
                                if (!owned) toggleDumbbell(wKg);
                                setSelectedDumbbellWeightKg(wKg);
                              }}
                              className={`h-9 rounded-lg border font-mono-tabular text-xs cursor-pointer transition-colors ${
                                isDefault
                                  ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                                  : owned
                                    ? 'border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                              }`}
                            >
                              {formatWeight(wKg, unit)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {step === 3 && (
              <>
                <div className="space-y-1.5">
                  <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                    Schedule & Style
                  </h1>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Finalize your weekly split, theme, and daily macro targets.
                  </p>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Weekly Split
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'push_pull_legs', label: 'PPL' },
                        { id: 'upper_lower', label: 'Upper/Lower' },
                        { id: 'full_body', label: 'Full Body' },
                      ] as { id: SplitType; label: string }[]
                    ).map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => setSplitType(sp.id)}
                        className={`h-10 px-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                          splitType === sp.id
                            ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {sp.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-between">
                    <span className="text-xs text-[var(--text-secondary)]">Days/Wk</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setWeeklySessionGoal((d) => Math.max(2, d - 1))}
                        className="w-7 h-7 rounded-md border border-[var(--border-hairline)] flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-mono-tabular text-sm font-semibold w-5 text-center">
                        {weeklySessionGoal}
                      </span>
                      <button
                        type="button"
                        onClick={() => setWeeklySessionGoal((d) => Math.min(7, d + 1))}
                        className="w-7 h-7 rounded-md border border-[var(--border-hairline)] flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <div className="p-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => setTheme('obsidian')}
                      className={`rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                        theme === 'obsidian'
                          ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      Black
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheme('paper')}
                      className={`rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                        theme === 'paper'
                          ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      Light
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      Calculated Daily Targets
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                      {displayWeight} {unit}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                      <div className="text-[10px] text-[var(--text-muted)]">Calories</div>
                      <div className="font-mono-tabular text-xs font-semibold">
                        {computedTargets.calories}
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                      <div className="text-[10px] text-[var(--text-muted)]">Protein</div>
                      <div className="font-mono-tabular text-xs font-semibold">
                        {computedTargets.protein}g
                      </div>
                    </div>
                    <div className="p-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                      <div className="text-[10px] text-[var(--text-muted)]">Water</div>
                      <div className="font-mono-tabular text-xs font-semibold">
                        {(computedTargets.waterMl / 1000).toFixed(1)}L
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom Navigation Dock */}
      <div className="flex items-center gap-2.5 pt-3 border-t border-[var(--border-hairline)]">
        {step > 0 && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={goBack}
            className="h-12 px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </motion.button>
        )}

        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={goNext}
          className="flex-1 h-12 px-5 rounded-xl bg-[var(--accent-bg)] text-[var(--accent-fg)] font-display text-xs font-semibold tracking-[0.12em] uppercase inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer"
        >
          <span>{step === STEP_TITLES.length - 1 ? 'Enter IronCore' : 'Continue'}</span>
          <ArrowRight className="w-4 h-4" />
        </motion.button>
      </div>
    </div>
  );
}
