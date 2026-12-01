import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ChevronRight, LayoutGrid, List, Search, Star, X } from 'lucide-react';
import {
  EquipmentMode,
  EquipmentType,
  Exercise,
  MuscleGroup,
  UserSettings,
} from '../types/fitness';
import {
  MUSCLE_ANATOMY_LABELS,
  formatWeight,
  getExerciseCategory,
  getExerciseTargetedArea,
  getGoldenReason,
  getTargetRepsWithBonus,
  isGoldenBestExercise,
} from '../utils/equipment';
import { MUSCLE_SHADE_PALETTE, resolveSecondaryMuscleGroups } from './BodyAnatomy2D';
import { ExerciseMedia } from './ExerciseMedia';

interface MuscleExercisesViewProps {
  muscle: MuscleGroup;
  exercises: Exercise[];
  settings: UserSettings;
  repBonusByExercise: Record<string, number>;
  onInspectExercise: (exercise: Exercise) => void;
}

type MuscleEquipFilter = 'all' | 'plate' | 'dumbbell_barbell' | 'bodyweight';

const EQUIP_FILTERS: { id: MuscleEquipFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'plate', label: 'Plates' },
  { id: 'dumbbell_barbell', label: 'DB + Bar' },
  { id: 'bodyweight', label: 'Bodyweight' },
];

function matchesMuscleEquip(type: EquipmentType, filter: MuscleEquipFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'dumbbell_barbell') return type === 'dumbbell' || type === 'barbell';
  return type === filter;
}

export function MuscleExercisesView({
  muscle,
  exercises,
  settings,
  repBonusByExercise,
  onInspectExercise,
}: MuscleExercisesViewProps) {
  const defaultFilter: MuscleEquipFilter =
    settings.equipmentMode === 'plate'
      ? 'plate'
      : settings.equipmentMode === 'dumbbell_barbell'
        ? 'dumbbell_barbell'
        : 'all';

  const [equipFilter, setEquipFilter] = useState<MuscleEquipFilter>(defaultFilter);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'list'>('cards');

  useEffect(() => {
    setEquipFilter(defaultFilter);
  }, [defaultFilter]);

  useEffect(() => {
    setSearchQuery('');
  }, [muscle]);

  const effectiveFilter: MuscleEquipFilter =
    settings.equipmentMode === 'plate' ? 'plate' : equipFilter;

  const goldenMode: EquipmentMode =
    effectiveFilter === 'plate' ? 'plate' : settings.equipmentMode;

  const isGoldThemeDark = settings.theme === 'obsidian';

  const { primaryMatches, synergistMatches } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matchesSearchAndEquip = (ex: Exercise) => {
      if (!matchesMuscleEquip(ex.equipmentType, effectiveFilter)) return false;
      if (q) {
        const hay = `${ex.name} ${ex.targetedArea || ''} ${getExerciseCategory(ex)} ${ex.equipmentType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    };

    const primary = exercises
      .filter((ex) => ex.muscleGroup === muscle && matchesSearchAndEquip(ex))
      .sort((a, b) => {
        const aBest = isGoldenBestExercise(a, goldenMode) ? 0 : 1;
        const bBest = isGoldenBestExercise(b, goldenMode) ? 0 : 1;
        return aBest - bBest;
      });

    const synergist = exercises.filter(
      (ex) =>
        ex.muscleGroup !== muscle &&
        resolveSecondaryMuscleGroups(ex.secondaryMuscles).includes(muscle) &&
        matchesSearchAndEquip(ex)
    );
    return { primaryMatches: primary, synergistMatches: synergist };
  }, [exercises, muscle, effectiveFilter, searchQuery, goldenMode]);

  const matchingExercises = useMemo(
    () => [...primaryMatches, ...synergistMatches],
    [primaryMatches, synergistMatches]
  );

  return (
    <div className="w-full space-y-4 pb-10">
      {/* Muscle Summary Header + Search + Category Types */}
      <div className="rounded-2xl iron-card p-4 space-y-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-1 h-9 rounded-full shrink-0"
            style={{
              background: `linear-gradient(180deg, ${MUSCLE_SHADE_PALETTE[muscle].light}, ${MUSCLE_SHADE_PALETTE[muscle].primary})`,
            }}
          />
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-[var(--text-muted)] font-mono-tabular truncate">
              {MUSCLE_ANATOMY_LABELS[muscle]}
            </div>
            <div className="mt-0.5 flex items-baseline justify-between gap-2">
              <h1 className="font-display text-2xl font-semibold text-[var(--text-primary)] truncate whitespace-nowrap">
                {muscle}
              </h1>
              <span className="text-[11px] font-mono-tabular text-[var(--text-muted)] whitespace-nowrap shrink-0">
                {primaryMatches.length} primary · {synergistMatches.length} secondary
              </span>
            </div>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${muscle.toLowerCase()} exercises or types...`}
            className="w-full h-9 pl-8 pr-8 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="w-7 h-7 flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Equipment Filter (strictly Plates Only when plate mode selected) */}
        <div className="space-y-2.5 pt-1 border-t border-[var(--border-hairline)]">
          {settings.equipmentMode === 'plate' ? (
            <div className="flex items-center justify-between gap-2 text-[11px] pt-1">
              <span className="font-medium text-[var(--text-primary)] truncate">
                Plates Only Mode
              </span>
              <span className="font-mono-tabular text-[var(--text-muted)] shrink-0">
                {formatWeight(settings.selectedPlateWeightKg, settings.unit)} plate
              </span>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-1.5 pt-1">
              {EQUIP_FILTERS.map((eq) => (
                <button
                  key={eq.id}
                  type="button"
                  onClick={() => setEquipFilter(eq.id)}
                  className={`h-8 px-1.5 rounded-lg text-[10px] font-medium truncate whitespace-nowrap transition-colors cursor-pointer ${
                    equipFilter === eq.id
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                  }`}
                >
                  {eq.label}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] w-fit">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`h-7 px-2.5 rounded-lg inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`h-7 px-2.5 rounded-lg inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>List</span>
              </button>
            </div>

            <span className="text-[11px] font-mono-tabular text-[var(--text-muted)] whitespace-nowrap">
              {matchingExercises.length} available
            </span>
          </div>
        </div>
      </div>

      {/* Available Exercises Cards OR List (Pure Browse & Form Guide — Golden Best Highlighted) */}
      {matchingExercises.length === 0 ? (
        <div className="py-12 text-center rounded-2xl border border-dashed border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]">
          No matching exercises found for {muscle}.
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 gap-4">
          {matchingExercises.map((ex, idx) => {
            const isPrimary = ex.muscleGroup === muscle;
            const isGold = isPrimary && isGoldenBestExercise(ex, goldenMode);
            const category = getExerciseCategory(ex);
            const targetReps = getTargetRepsWithBonus(
              ex.defaultReps,
              repBonusByExercise[ex.id] || 0
            );
            const loadKg =
              ex.equipmentType === 'plate'
                ? settings.selectedPlateWeightKg
                : ex.equipmentType === 'dumbbell'
                  ? settings.selectedDumbbellWeightKg
                  : ex.defaultTargetWeightKg;

            return (
              <motion.button
                key={ex.id}
                type="button"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.26,
                  delay: Math.min(idx * 0.03, 0.2),
                  ease: [0.16, 1, 0.3, 1],
                }}
                whileTap={{ scale: 0.985 }}
                onClick={() => onInspectExercise(ex)}
                className={`w-full rounded-2xl border overflow-hidden flex flex-col transition-all duration-200 cursor-pointer text-left shadow-[var(--card-shadow)] ${
                  isGold
                    ? isGoldThemeDark
                      ? 'border-[#D4AF37] bg-[#161205]'
                      : 'border-[#B8860B] bg-[#FFFDF2]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-white">
                  <ExerciseMedia exercise={ex} variant="card" />
                </div>

                <div className="p-4 w-full flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    {isGold && (
                      <div
                        className={`inline-flex items-center gap-1 text-[11px] font-mono-tabular font-semibold tracking-wide uppercase ${
                          isGoldThemeDark ? 'text-[#F5C542]' : 'text-[#9A7209]'
                        }`}
                      >
                        <Star className="w-3.5 h-3.5 fill-current shrink-0" />
                        <span>Golden Best · #1 for {muscle}</span>
                      </div>
                    )}

                    <div className="text-[11px] font-mono-tabular text-[var(--text-muted)] truncate whitespace-nowrap capitalize">
                      {isPrimary ? 'Primary' : 'Synergist'} · {category} ·{' '}
                      {getExerciseTargetedArea(ex)} · {ex.equipmentType}
                    </div>
                    <h2 className="font-display text-lg font-semibold text-[var(--text-primary)] truncate whitespace-nowrap">
                      {ex.name}
                    </h2>
                    {isGold && (
                      <div
                        className={`text-xs leading-snug ${
                          isGoldThemeDark ? 'text-[#EBD698]' : 'text-[#6B4F05]'
                        }`}
                      >
                        {getGoldenReason(ex)}
                      </div>
                    )}
                    <div className="font-mono-tabular text-xs text-[var(--text-secondary)] truncate whitespace-nowrap">
                      {ex.equipmentType === 'bodyweight'
                        ? `Bodyweight · ${ex.defaultSets} × ${targetReps} reps`
                        : `${formatWeight(loadKg, settings.unit)} · ${ex.defaultSets} × ${targetReps} reps`}
                    </div>
                  </div>

                  <ChevronRight
                    className={`w-4 h-4 shrink-0 ${
                      isGold
                        ? isGoldThemeDark
                          ? 'text-[#F5C542]'
                          : 'text-[#9A7209]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  />
                </div>
              </motion.button>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] divide-y divide-[var(--border-hairline)] overflow-hidden">
          {matchingExercises.map((ex) => {
            const isPrimary = ex.muscleGroup === muscle;
            const isGold = isPrimary && isGoldenBestExercise(ex, goldenMode);
            const category = getExerciseCategory(ex);
            const targetReps = getTargetRepsWithBonus(
              ex.defaultReps,
              repBonusByExercise[ex.id] || 0
            );
            return (
              <button
                key={ex.id}
                type="button"
                onClick={() => onInspectExercise(ex)}
                className={`w-full px-4 py-3.5 flex items-center justify-between gap-3 transition-colors text-left cursor-pointer ${
                  isGold
                    ? isGoldThemeDark
                      ? 'bg-[#171204] hover:bg-[#1F1806]'
                      : 'bg-[#FFFDF2] hover:bg-[#FDF7DC]'
                    : 'hover:bg-[var(--bg-surface-elevated)]'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div
                    className={`w-16 h-12 rounded-xl overflow-hidden border shrink-0 bg-white ${
                      isGold
                        ? isGoldThemeDark
                          ? 'border-[#D4AF37]'
                          : 'border-[#B8860B]'
                        : 'border-[var(--border-hairline)]'
                    }`}
                  >
                    <ExerciseMedia exercise={ex} variant="thumb" />
                  </div>
                  <div className="min-w-0 flex-1">
                    {isGold && (
                      <div
                        className={`inline-flex items-center gap-1 text-[10px] font-mono-tabular font-semibold uppercase ${
                          isGoldThemeDark ? 'text-[#F5C542]' : 'text-[#9A7209]'
                        }`}
                      >
                        <Star className="w-3 h-3 fill-current" />
                        <span>Golden Best</span>
                      </div>
                    )}
                    <div className="font-display text-sm sm:text-base font-semibold text-[var(--text-primary)] truncate whitespace-nowrap">
                      {ex.name}
                    </div>
                    <div className="mt-0.5 text-xs text-[var(--text-muted)] truncate whitespace-nowrap">
                      {isPrimary ? 'Primary' : 'Synergist'} · {category} · {ex.equipmentType} ·{' '}
                      {ex.defaultSets}×{targetReps} reps
                    </div>
                  </div>
                </div>

                <ChevronRight
                  className={`w-4 h-4 shrink-0 ${
                    isGold
                      ? isGoldThemeDark
                        ? 'text-[#F5C542]'
                        : 'text-[#9A7209]'
                      : 'text-[var(--text-muted)]'
                  }`}
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
