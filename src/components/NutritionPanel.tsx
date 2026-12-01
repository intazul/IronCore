import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Coffee,
  Copy,
  Droplets,
  Flame,
  Minus,
  Moon,
  Plus,
  Sparkles,
  Trash2,
  Check,
  Utensils,
} from 'lucide-react';
import {
  DailyNutritionLog,
  MealEntry,
  MealSlot,
  NutritionTargets,
  WeightUnit,
} from '../types/fitness';
import { QUICK_MEAL_PRESETS } from '../data/seedData';
import { EcgPulseLine } from './EcgPulseLine';

interface NutritionPanelProps {
  log: DailyNutritionLog;
  targets: NutritionTargets;
  bodyweightKg: number;
  unit: WeightUnit;
  carbCyclingEnabled?: boolean;
  recoveryMode?: boolean;
  isTrainingDay?: boolean;
  sweatBonusMl?: number;
  onAddMeal: (meal: Omit<MealEntry, 'id' | 'time'>) => void;
  onRemoveMeal: (id: string) => void;
  onAdjustWater: (deltaMl: number) => void;
  onAdjustCaffeine: (deltaMg: number) => void;
  onUpdateSleep: (hours: number) => void;
  onUpdateReadiness: (score: number) => void;
  onToggleSupplement: (name: string) => void;
  onApplyDietGoalPreset: (goal: 'cut' | 'maintain' | 'lean_bulk') => void;
}

const SUPPLEMENTS = [
  'Creatine 5g',
  'Electrolytes',
  'Omega-3',
  'Magnesium',
  'Vitamin D3',
  'Zinc + B6',
];

const MEAL_SLOTS: ('All' | MealSlot)[] = [
  'All',
  'Breakfast',
  'Pre-Workout',
  'Post-Workout',
  'Dinner',
  'Snack',
];

const MICRO_BOOSTERS: {
  label: string;
  sub: string;
  meal: Omit<MealEntry, 'id' | 'time'>;
}[] = [
  {
    label: '+25g Whey',
    sub: '105 kcal',
    meal: {
      name: 'Whey Isolate Scoop',
      slot: 'Snack',
      calories: 105,
      protein: 25,
      carbs: 1,
      fat: 0,
      fiber: 0,
    },
  },
  {
    label: '+Banana',
    sub: '27g Carbs',
    meal: {
      name: 'Medium Banana',
      slot: 'Pre-Workout',
      calories: 105,
      protein: 1,
      carbs: 27,
      fat: 0,
      fiber: 3,
    },
  },
  {
    label: '+Almonds',
    sub: '15g · 90 kcal',
    meal: {
      name: 'Roasted Almonds (15g)',
      slot: 'Snack',
      calories: 90,
      protein: 3,
      carbs: 3,
      fat: 8,
      fiber: 2,
    },
  },
];

export function NutritionPanel({
  log,
  targets,
  bodyweightKg,
  carbCyclingEnabled = false,
  recoveryMode = false,
  isTrainingDay = false,
  sweatBonusMl = 0,
  onAddMeal,
  onRemoveMeal,
  onAdjustWater,
  onAdjustCaffeine,
  onUpdateSleep,
  onUpdateReadiness,
  onToggleSupplement,
  onApplyDietGoalPreset,
}: NutritionPanelProps) {
  const [selectedSlot, setSelectedSlot] = useState<'All' | MealSlot>('All');
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [showGoalTuner, setShowGoalTuner] = useState(false);
  const [showMealsList, setShowMealsList] = useState(true);
  const [name, setName] = useState('');
  const [customSlot, setCustomSlot] = useState<MealSlot>('Post-Workout');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [fiber, setFiber] = useState('');

  const totals = useMemo(
    () =>
      log.meals.reduce(
        (acc, m) => ({
          calories: acc.calories + m.calories,
          protein: acc.protein + m.protein,
          carbs: acc.carbs + m.carbs,
          fat: acc.fat + m.fat,
          fiber: acc.fiber + (m.fiber || 0),
        }),
        { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
      ),
    [log.meals]
  );

  const calPct = Math.min(100, Math.round((totals.calories / Math.max(1, targets.calories)) * 100));
  const waterPct = Math.min(100, Math.round((log.waterMl / Math.max(1, targets.waterMl)) * 100));
  const caffeineMg = log.caffeineMg ?? 0;
  const caffeinePct = Math.min(100, Math.round((caffeineMg / 400) * 100));
  const fiberTarget = 32;
  const fiberPct = Math.min(100, Math.round((totals.fiber / fiberTarget) * 100));

  const remainingKcal = Math.max(0, targets.calories - totals.calories);
  const overKcal = Math.max(0, totals.calories - targets.calories);
  const remainingProtein = Math.max(0, targets.protein - totals.protein);
  const remainingCarbs = Math.max(0, targets.carbs - totals.carbs);
  const remainingFat = Math.max(0, targets.fat - totals.fat);

  const macros = [
    {
      label: 'Protein',
      current: totals.protein,
      target: targets.protein,
      color: '#10B981',
      unit: 'g',
    },
    {
      label: 'Carbs',
      current: totals.carbs,
      target: targets.carbs,
      color: '#F59E0B',
      unit: 'g',
    },
    {
      label: 'Fat',
      current: totals.fat,
      target: targets.fat,
      color: '#6366F1',
      unit: 'g',
    },
  ];

  const cycleLabel = carbCyclingEnabled
    ? recoveryMode
      ? 'Recovery Day · -12% Carbs'
      : isTrainingDay
        ? 'Training Day · +15% Carbs'
        : 'Rest Baseline'
    : 'Balanced Targets';

  const advisorHint = useMemo(() => {
    if (remainingProtein >= 35) {
      return `${remainingProtein}g protein left today — add Grilled Chicken, Whey Isolate, or Lean Beef.`;
    }
    if (waterPct < 60) {
      return `Hydration at ${waterPct}% — drink 500 ml now to support recovery and pump.`;
    }
    if (totals.fiber < 18) {
      return `Fiber is ${totals.fiber}g/${fiberTarget}g — add Salmon & Quinoa or Oats for digestion.`;
    }
    if (overKcal > 150) {
      return `${overKcal} kcal above daily budget — prioritize hydration and light recovery flow.`;
    }
    return `Macros are well-paced — ${remainingKcal} kcal remaining for today.`;
  }, [remainingProtein, waterPct, totals.fiber, overKcal, remainingKcal]);

  const filteredPresets = useMemo(
    () =>
      selectedSlot === 'All'
        ? QUICK_MEAL_PRESETS
        : QUICK_MEAL_PRESETS.filter((p) => p.slot === selectedSlot),
    [selectedSlot]
  );

  const computedCustomKcal = useMemo(() => {
    const parsedCal = Math.max(0, Number(calories) || 0);
    const parsedP = Math.max(0, Number(protein) || 0);
    const parsedC = Math.max(0, Number(carbs) || 0);
    const parsedF = Math.max(0, Number(fat) || 0);
    return parsedCal > 0 ? parsedCal : parsedP * 4 + parsedC * 4 + parsedF * 9;
  }, [calories, protein, carbs, fat]);

  const handleSubmitCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedP = Math.max(0, Number(protein) || 0);
    const parsedC = Math.max(0, Number(carbs) || 0);
    const parsedF = Math.max(0, Number(fat) || 0);
    const parsedFib = Math.max(0, Number(fiber) || 0);

    if (!name.trim() && computedCustomKcal === 0) return;

    onAddMeal({
      name: name.trim() || 'Custom Recovery Meal',
      slot: customSlot,
      calories: Math.round(computedCustomKcal),
      protein: Math.round(parsedP),
      carbs: Math.round(parsedC),
      fat: Math.round(parsedF),
      fiber: Math.round(parsedFib),
    });

    setName('');
    setCalories('');
    setProtein('');
    setCarbs('');
    setFat('');
    setFiber('');
    setShowCustomForm(false);
  };

  // Ring geometry
  const ringR = 38;
  const ringCirc = 2 * Math.PI * ringR;
  const ringDashOffset = ringCirc * (1 - calPct / 100);
  const readiness = log.readinessScore ?? 4;

  return (
    <div className="w-full mx-auto space-y-4 pb-10">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
        <div className="min-w-0">
          <h1 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)] truncate whitespace-nowrap">
            Diet, Fuel & Hydration
          </h1>
          <p className="text-[11px] text-[var(--text-muted)] truncate whitespace-nowrap">
            {cycleLabel}
            {sweatBonusMl > 0 ? ` · +${sweatBonusMl} ml sweat` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowGoalTuner((v) => !v)}
          className={`h-8 px-2.5 rounded-xl border text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            showGoalTuner
              ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
          }`}
        >
          <Flame className="w-3 h-3" />
          <span>Goal Preset</span>
        </button>
      </div>

      {/* Collapsible Quick Goal Calibrator */}
      <AnimatePresence initial={false}>
        {showGoalTuner && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="rounded-2xl iron-card p-3.5 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[var(--text-primary)]">
                  Auto-Calibrate Targets ({bodyweightKg} kg)
                </span>
                <span className="font-mono-tabular text-[var(--text-muted)]">
                  2.1–2.3g/kg Protein
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'cut', label: 'Lean Cut', hint: '-350 kcal' },
                    { id: 'maintain', label: 'Recomp', hint: 'Maintenance' },
                    { id: 'lean_bulk', label: 'Lean Bulk', hint: '+250 kcal' },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      onApplyDietGoalPreset(preset.id);
                      setShowGoalTuner(false);
                    }}
                    className="p-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] text-left transition-colors cursor-pointer"
                  >
                    <div className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
                      {preset.label}
                    </div>
                    <div className="text-[10px] font-mono-tabular text-[var(--text-muted)] truncate">
                      {preset.hint}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Energy Ring + Macro Breakdown + Smart Advisor */}
      <section className="rounded-2xl iron-card p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-4">
          {/* SVG Calorie Ring */}
          <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 96 96" className="w-full h-full -rotate-90">
              <circle
                cx="48"
                cy="48"
                r={ringR}
                fill="none"
                stroke="var(--ring-track)"
                strokeWidth="7"
              />
              <motion.circle
                cx="48"
                cy="48"
                r={ringR}
                fill="none"
                stroke={overKcal > 0 ? '#EF4444' : '#10B981'}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                initial={false}
                animate={{ strokeDashoffset: ringDashOffset }}
                transition={{ type: 'spring', stiffness: 120, damping: 20 }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono-tabular text-base font-bold text-[var(--text-primary)] leading-none">
                {overKcal > 0 ? `+${overKcal}` : remainingKcal}
              </span>
              <span className="mt-0.5 text-[9px] font-mono-tabular uppercase tracking-wider text-[var(--text-muted)]">
                {overKcal > 0 ? 'kcal over' : 'kcal left'}
              </span>
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-display text-sm font-semibold text-[var(--text-primary)]">
                Daily Energy
              </span>
              <span className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap">
                {totals.calories.toLocaleString()} / {targets.calories.toLocaleString()}
              </span>
            </div>

            <div className="text-[11px] font-mono-tabular text-[var(--text-secondary)]">
              Remaining · {remainingProtein}g P · {remainingCarbs}g C · {remainingFat}g F
            </div>

            {/* Macro Energy Ratio Split */}
            {(() => {
              const pKcal = totals.protein * 4;
              const cKcal = totals.carbs * 4;
              const fKcal = totals.fat * 9;
              const totalMacroKcal = Math.max(1, pKcal + cKcal + fKcal);
              const pShare = Math.round((pKcal / totalMacroKcal) * 100);
              const cShare = Math.round((cKcal / totalMacroKcal) * 100);
              const fShare = Math.max(0, 100 - pShare - cShare);
              return (
                <div className="pt-1">
                  <div className="h-1.5 w-full rounded-full overflow-hidden flex gap-[2px] bg-[var(--bg-surface-subtle)]">
                    <div
                      className="h-full bg-[#10B981] transition-all duration-300"
                      style={{ width: `${pShare}%` }}
                    />
                    <div
                      className="h-full bg-[#F59E0B] transition-all duration-300"
                      style={{ width: `${cShare}%` }}
                    />
                    <div
                      className="h-full bg-[#6366F1] transition-all duration-300"
                      style={{ width: `${fShare}%` }}
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[10px] font-mono-tabular text-[var(--text-muted)]">
                    <span>Ratio</span>
                    <span>
                      P {pShare}% · C {cShare}% · F {fShare}%
                    </span>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        {/* 3 Color-Keyed Macro Progress Rows + Fiber */}
        <div className="space-y-3 pt-2 border-t border-[var(--border-hairline)]">
          {macros.map((m) => {
            const pct = Math.min(100, Math.round((m.current / Math.max(1, m.target)) * 100));
            return (
              <div key={m.label}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-[var(--text-secondary)]">{m.label}</span>
                  <span className="font-mono-tabular text-[var(--text-primary)]">
                    {m.current}
                    <span className="text-[var(--text-muted)]">
                      {' '}
                      / {m.target}
                      {m.unit} ({pct}%)
                    </span>
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[var(--bg-surface-subtle)] overflow-hidden">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ backgroundColor: m.color }}
                    initial={false}
                    animate={{ width: `${pct}%` }}
                    transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                  />
                </div>
              </div>
            );
          })}

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-medium text-[var(--text-secondary)]">Dietary Fiber</span>
              <span className="font-mono-tabular text-[var(--text-primary)]">
                {totals.fiber}
                <span className="text-[var(--text-muted)]"> / {fiberTarget}g</span>
              </span>
            </div>
            <div className="h-1 w-full rounded-full bg-[var(--bg-surface-subtle)] overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-[#06B6D4]"
                initial={false}
                animate={{ width: `${fiberPct}%` }}
                transition={{ type: 'spring', stiffness: 120, damping: 20 }}
              />
            </div>
          </div>
        </div>

        {/* Contextual Fuel Advisor */}
        <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-start gap-2.5 text-[11px] text-[var(--text-secondary)]">
          <Sparkles className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
          <span className="leading-relaxed">{advisorHint}</span>
        </div>
      </section>

      {/* Meal Logging & Timing Presets */}
      <section className="rounded-2xl iron-card p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Utensils className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
            <h2 className="font-display text-sm font-semibold text-[var(--text-primary)] truncate">
              Meal Logger & Library
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setShowCustomForm((prev) => !prev)}
            className={`inline-flex items-center gap-1 text-[11px] font-medium transition-colors cursor-pointer h-8 px-2.5 rounded-xl border whitespace-nowrap shrink-0 ${
              showCustomForm
                ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showCustomForm ? 'Close' : 'Custom Meal'}</span>
          </button>
        </div>

        {/* 1-Tap Micro Macro Boosters */}
        <div className="grid grid-cols-3 gap-1.5">
          {MICRO_BOOSTERS.map((b) => (
            <motion.button
              key={b.label}
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onAddMeal(b.meal)}
              className="p-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] text-left transition-colors cursor-pointer"
            >
              <div className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
                {b.label}
              </div>
              <div className="text-[10px] font-mono-tabular text-[var(--text-muted)] truncate">
                {b.sub}
              </div>
            </motion.button>
          ))}
        </div>

        {/* Custom Meal Form */}
        <AnimatePresence initial={false}>
          {showCustomForm && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              onSubmit={handleSubmitCustom}
              className="overflow-hidden"
            >
              <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-elevated)] space-y-2.5">
                <div className="grid grid-cols-3 gap-1">
                  {(['Breakfast', 'Pre-Workout', 'Post-Workout', 'Dinner', 'Snack'] as MealSlot[]).map(
                    (sl) => (
                      <button
                        key={sl}
                        type="button"
                        onClick={() => setCustomSlot(sl)}
                        className={`h-7 px-1.5 rounded-lg text-[10px] font-medium truncate transition-colors cursor-pointer ${
                          customSlot === sl
                            ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                            : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {sl}
                      </button>
                    )
                  )}
                </div>

                <input
                  type="text"
                  placeholder="Meal or food name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
                />
                <div className="grid grid-cols-5 gap-1.5">
                  <input
                    type="number"
                    min={0}
                    placeholder="kcal"
                    value={calories}
                    onChange={(e) => setCalories(e.target.value)}
                    className="px-2 py-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[11px] font-mono-tabular text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="P(g)"
                    value={protein}
                    onChange={(e) => setProtein(e.target.value)}
                    className="px-2 py-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[11px] font-mono-tabular text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="C(g)"
                    value={carbs}
                    onChange={(e) => setCarbs(e.target.value)}
                    className="px-2 py-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[11px] font-mono-tabular text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="F(g)"
                    value={fat}
                    onChange={(e) => setFat(e.target.value)}
                    className="px-2 py-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[11px] font-mono-tabular text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Fib"
                    value={fiber}
                    onChange={(e) => setFiber(e.target.value)}
                    className="px-2 py-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[11px] font-mono-tabular text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full h-9 rounded-lg bg-[var(--accent-bg)] text-[var(--accent-fg)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  Log Meal · {Math.round(computedCustomKcal)} kcal
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Slot Filter */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
          {MEAL_SLOTS.map((slot) => (
            <button
              key={slot}
              type="button"
              onClick={() => setSelectedSlot(slot)}
              className={`h-7 px-2.5 rounded-lg text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedSlot === slot
                  ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
              }`}
            >
              {slot}
            </button>
          ))}
        </div>

        {/* Presets Grid */}
        <div className="grid grid-cols-2 gap-2">
          {filteredPresets.map((preset) => (
            <motion.button
              key={preset.name}
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => onAddMeal(preset)}
              className="text-left p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] transition-colors cursor-pointer min-w-0"
            >
              <div className="text-[11px] font-semibold text-[var(--text-primary)] truncate whitespace-nowrap">
                {preset.name}
              </div>
              <div className="mt-0.5 font-mono-tabular text-[10px] text-[var(--text-muted)] truncate whitespace-nowrap">
                {preset.calories} kcal · {preset.protein}g P · {preset.slot}
              </div>
            </motion.button>
          ))}
        </div>

        {/* Collapsible Logged Meals Ledger */}
        <div className="pt-1 border-t border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={() => setShowMealsList((v) => !v)}
            className="w-full flex items-center justify-between py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Today&apos;s Meal Ledger ({log.meals.length})</span>
            {showMealsList ? (
              <ChevronUp className="w-4 h-4 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 shrink-0" />
            )}
          </button>

          <AnimatePresence initial={false}>
            {showMealsList && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] max-h-56 overflow-y-auto">
                  {log.meals.length === 0 ? (
                    <p className="py-3 text-xs text-[var(--text-muted)]">
                      No meals logged today yet.
                    </p>
                  ) : (
                    log.meals.map((meal) => (
                      <div
                        key={meal.id}
                        className="py-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium text-[var(--text-primary)] truncate whitespace-nowrap">
                            {meal.name}
                          </div>
                          <div className="font-mono-tabular text-[10px] text-[var(--text-muted)] truncate whitespace-nowrap">
                            {meal.time}
                            {meal.slot ? ` · ${meal.slot}` : ''} · {meal.calories} kcal · P
                            {meal.protein}/C{meal.carbs}/F{meal.fat}
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            aria-label={`Log another ${meal.name}`}
                            title="Log again"
                            onClick={() =>
                              onAddMeal({
                                name: meal.name,
                                slot: meal.slot,
                                calories: meal.calories,
                                protein: meal.protein,
                                carbs: meal.carbs,
                                fat: meal.fat,
                                fiber: meal.fiber,
                              })
                            }
                            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${meal.name}`}
                            onClick={() => onRemoveMeal(meal.id)}
                            className="p-1.5 text-[var(--text-muted)] hover:text-[#EF4444] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* Hydration & Caffeine Tracker */}
      <section className="rounded-2xl iron-card p-4 sm:p-5 space-y-4">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 whitespace-nowrap min-w-0">
              <Droplets className="w-4 h-4 text-[#06B6D4] shrink-0" />
              <span className="font-display text-sm font-semibold text-[var(--text-primary)] whitespace-nowrap">
                Hydration Vessel
              </span>
              {sweatBonusMl > 0 && (
                <span className="font-mono-tabular text-[10px] text-[var(--text-muted)] truncate whitespace-nowrap">
                  (+{sweatBonusMl} ml sweat)
                </span>
              )}
            </div>
            <span className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0">
              {(log.waterMl / 1000).toFixed(2)} L{' '}
              <span className="text-[var(--text-muted)] font-normal">
                / {(targets.waterMl / 1000).toFixed(1)} L ({waterPct}%)
              </span>
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-[var(--bg-surface-subtle)] overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-[#06B6D4]"
              initial={false}
              animate={{ width: `${waterPct}%` }}
              transition={{ type: 'spring', stiffness: 120, damping: 18 }}
            />
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onAdjustWater(-250)}
              className="h-9 rounded-xl border border-[var(--border-hairline)] text-[11px] font-mono-tabular text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              -250ml
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onAdjustWater(250)}
              className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] font-mono-tabular font-medium text-[var(--text-primary)] cursor-pointer"
            >
              +250ml
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onAdjustWater(500)}
              className="h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] font-mono-tabular font-medium text-[var(--text-primary)] cursor-pointer"
            >
              +500ml
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onAdjustWater(750)}
              className="h-9 rounded-xl bg-[var(--accent-bg)] text-[11px] font-mono-tabular font-semibold text-[var(--accent-fg)] cursor-pointer"
            >
              +750ml
            </motion.button>
          </div>
        </div>

        {/* Caffeine Budget */}
        <div className="pt-3.5 border-t border-[var(--border-hairline)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Coffee className="w-4 h-4 text-[#F59E0B] shrink-0" />
              <span className="font-display text-sm font-semibold text-[var(--text-primary)]">
                Caffeine Intake
              </span>
            </div>
            <span className="font-mono-tabular text-xs text-[var(--text-primary)]">
              {caffeineMg} <span className="text-[var(--text-muted)]">/ 400 mg</span>
            </span>
          </div>

          <div className="h-1.5 w-full rounded-full bg-[var(--bg-surface-subtle)] overflow-hidden">
            <motion.div
              className="h-full rounded-full"
              style={{ backgroundColor: caffeineMg > 380 ? '#EF4444' : '#F59E0B' }}
              initial={false}
              animate={{ width: `${caffeinePct}%` }}
              transition={{ type: 'spring', stiffness: 120, damping: 18 }}
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => onAdjustCaffeine(-50)}
              className="h-8 rounded-xl border border-[var(--border-hairline)] text-[11px] font-mono-tabular text-[var(--text-secondary)] cursor-pointer"
            >
              -50 mg
            </button>
            <button
              type="button"
              onClick={() => onAdjustCaffeine(100)}
              className="h-8 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] font-mono-tabular text-[var(--text-primary)] cursor-pointer"
            >
              +100mg Coffee
            </button>
            <button
              type="button"
              onClick={() => onAdjustCaffeine(200)}
              className="h-8 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] font-mono-tabular text-[var(--text-primary)] cursor-pointer"
            >
              +200mg Pre
            </button>
          </div>
        </div>
      </section>

      {/* Recovery Biometrics & Daily Stack */}
      <section className="rounded-2xl iron-card p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Activity className="w-4 h-4 text-[#10B981] shrink-0" />
            <h2 className="font-display text-sm font-semibold text-[var(--text-primary)] truncate">
              Recovery Biometrics
            </h2>
          </div>
          <span className="font-mono-tabular text-xs text-[var(--text-secondary)] whitespace-nowrap">
            {(totals.protein / Math.max(1, bodyweightKg)).toFixed(2)} g/kg Protein
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          {/* Sleep Duration Stepper */}
          <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Moon className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
              <span className="text-xs font-medium text-[var(--text-secondary)] truncate whitespace-nowrap">
                Sleep Duration
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onUpdateSleep(Math.max(3, (log.sleepHours ?? 7.5) - 0.5))}
                className="w-7 h-7 rounded-lg border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="font-mono-tabular text-xs font-semibold w-10 text-center">
                {(log.sleepHours ?? 7.5).toFixed(1)}h
              </span>
              <button
                type="button"
                onClick={() => onUpdateSleep(Math.min(12, (log.sleepHours ?? 7.5) + 0.5))}
                className="w-7 h-7 rounded-lg border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* CNS Readiness 1..5 with Live ECG Trace */}
          <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap">
                CNS Readiness ({readiness}/5)
              </span>
              <EcgPulseLine
                height={18}
                speedSec={readiness >= 4 ? 2.0 : 2.8}
                strokeColor={readiness >= 4 ? '#10B981' : '#F59E0B'}
                className="w-[82px]"
              />
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((score) => (
                <button
                  key={score}
                  type="button"
                  onClick={() => onUpdateReadiness(score)}
                  className={`h-8 rounded-lg font-mono-tabular text-xs font-semibold border transition-colors cursor-pointer ${
                    readiness === score
                      ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)]'
                      : 'border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {score}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Recovery Stack Checklist */}
        <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span className="font-medium">Daily Recovery Stack</span>
            <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
              {(log.supplementsTaken || []).length}/{SUPPLEMENTS.length} taken
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {SUPPLEMENTS.map((supp) => {
              const checked = (log.supplementsTaken || []).includes(supp);
              return (
                <button
                  key={supp}
                  type="button"
                  onClick={() => onToggleSupplement(supp)}
                  className={`h-10 px-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    checked
                      ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <span className="truncate whitespace-nowrap">{supp}</span>
                  {checked && <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
