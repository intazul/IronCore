import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  ChevronDown,
  Dumbbell,
  Flame,
  Minus,
  Palette,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  User,
  Wrench,
} from 'lucide-react';
import {
  EquipmentMode,
  ExperienceLevel,
  SplitType,
  TrainingGoal,
  UserSettings,
  WeightUnit,
} from '../types/fitness';
import { formatWeight, fromDisplayWeight, toDisplayWeight } from '../utils/equipment';

interface SettingsViewProps {
  settings: UserSettings;
  onUpdateSettings: (updater: (prev: UserSettings) => UserSettings) => void;
  onResetDefaults: () => void;
  onReplayOnboarding: () => void;
}

type SettingsSectionId =
  | 'profile'
  | 'equipment'
  | 'barbell'
  | 'schedule'
  | 'appearance'
  | 'nutrition'
  | 'reset';

const ALL_SECTION_IDS: SettingsSectionId[] = [
  'profile',
  'equipment',
  'barbell',
  'schedule',
  'appearance',
  'nutrition',
  'reset',
];

const STANDARD_PLATES_KG = ['25', '20', '15', '10', '5', '2.5', '1.25'];
const SINGLE_PLATE_CHOICES_KG = [2.5, 5, 10, 15, 20, 25];
const STANDARD_DUMBBELLS_KG = [2.5, 5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5, 25, 30, 35, 40, 45];

interface CollapsibleCardProps {
  id: SettingsSectionId;
  title: string;
  summary: string;
  icon: ReactNode;
  open: boolean;
  onToggle: (id: SettingsSectionId) => void;
  children: ReactNode;
}

function CollapsibleSectionCard({
  id,
  title,
  summary,
  icon,
  open,
  onToggle,
  children,
}: CollapsibleCardProps) {
  return (
    <section className="rounded-2xl iron-card overflow-hidden">
      <button
        type="button"
        onClick={() => onToggle(id)}
        aria-expanded={open}
        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-surface-elevated)] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <span className="w-9 h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-center shrink-0 text-[var(--text-primary)]">
            {icon}
          </span>
          <div className="min-w-0 flex-1">
            <div className="font-display text-sm font-semibold text-[var(--text-primary)] truncate whitespace-nowrap">
              {title}
            </div>
            <div className="text-[11px] font-mono-tabular text-[var(--text-muted)] truncate whitespace-nowrap">
              {summary}
            </div>
          </div>
        </div>

        <ChevronDown
          className={`w-4 h-4 text-[var(--text-muted)] shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-3">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

export function SettingsView({
  settings,
  onUpdateSettings,
  onResetDefaults,
  onReplayOnboarding,
}: SettingsViewProps) {
  const [openSections, setOpenSections] = useState<Set<SettingsSectionId>>(() => new Set());

  const toggleSection = (id: SettingsSectionId) => {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allExpanded = openSections.size === ALL_SECTION_IDS.length;
  const toggleAllSections = () => {
    setOpenSections(allExpanded ? new Set() : new Set(ALL_SECTION_IDS));
  };

  const adjustPlatePairs = (plateKey: string, delta: number) => {
    onUpdateSettings((prev) => {
      const current = prev.equipment.platePairsKg[plateKey] || 0;
      const next = Math.max(0, Math.min(8, current + delta));
      return {
        ...prev,
        equipment: {
          ...prev.equipment,
          platePairsKg: {
            ...prev.equipment.platePairsKg,
            [plateKey]: next,
          },
        },
      };
    });
  };

  const toggleDumbbell = (weightKg: number) => {
    onUpdateSettings((prev) => {
      const exists = prev.equipment.availableDumbbellsKg.includes(weightKg);
      const nextList = exists
        ? prev.equipment.availableDumbbellsKg.filter((w) => w !== weightKg)
        : [...prev.equipment.availableDumbbellsKg, weightKg].sort((a, b) => a - b);
      return {
        ...prev,
        equipment: {
          ...prev.equipment,
          availableDumbbellsKg: nextList.length > 0 ? nextList : [weightKg],
        },
      };
    });
  };

  const setUnit = (unit: WeightUnit) => {
    onUpdateSettings((prev) => ({ ...prev, unit }));
  };

  const setSplit = (splitType: SplitType) => {
    onUpdateSettings((prev) => ({ ...prev, splitType }));
  };

  const setEquipmentMode = (equipmentMode: EquipmentMode) => {
    onUpdateSettings((prev) => ({ ...prev, equipmentMode }));
  };

  const autoCalculateMacrosFromProfile = () => {
    const bw = settings.bodyweightKg || 78;
    const baseKcal = Math.round(bw * 31);
    const goalOffset =
      settings.trainingGoal === 'hypertrophy'
        ? 220
        : settings.trainingGoal === 'strength'
          ? 280
          : settings.trainingGoal === 'fat_loss'
            ? -360
            : 0;
    const calories = Math.max(1500, Math.round((baseKcal + goalOffset) / 10) * 10);
    const protein = Math.round(bw * (settings.trainingGoal === 'fat_loss' ? 2.3 : 2.1));
    const fat = Math.round((calories * 0.25) / 9);
    const carbs = Math.max(90, Math.round((calories - protein * 4 - fat * 9) / 4));
    const waterMl = Math.round((bw * 40) / 100) * 100;
    onUpdateSettings((prev) => ({
      ...prev,
      nutritionTargets: { calories, protein, carbs, fat, waterMl },
    }));
  };

  const totalPlatePairs = Object.values(settings.equipment.platePairsKg).reduce(
    (sum, n) => sum + (n || 0),
    0
  );

  const equipModeSummary =
    settings.equipmentMode === 'plate'
      ? `Plates Only · ${formatWeight(settings.selectedPlateWeightKg, settings.unit)}`
      : settings.equipmentMode === 'dumbbell_barbell'
        ? `DB + Barbell · ${formatWeight(settings.selectedDumbbellWeightKg, settings.unit)} DB`
        : `All Iron · ${settings.equipment.availableDumbbellsKg.length} DB pairs`;

  const splitSummaryLabel =
    settings.splitType === 'push_pull_legs'
      ? 'PPL'
      : settings.splitType === 'upper_lower'
        ? 'Upper/Lower'
        : 'Full Body';

  return (
    <div className="w-full space-y-3 pb-10">
      <div className="pb-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="font-display text-lg font-semibold text-[var(--text-primary)] truncate">
            Settings & Equipment
          </h1>
          <p className="text-[11px] text-[var(--text-muted)] truncate">
            Tap any section below to configure
          </p>
        </div>

        <button
          type="button"
          onClick={toggleAllSections}
          className="h-8 px-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {allExpanded ? 'Collapse All' : 'Expand All'}
        </button>
      </div>

      {/* 1. Athlete Profile & Biometrics */}
      <CollapsibleSectionCard
        id="profile"
        title="Athlete Profile"
        summary={`${settings.athleteName || 'Athlete'} · ${toDisplayWeight(settings.bodyweightKg || 78, settings.unit)} ${settings.unit} · ${settings.experienceLevel}`}
        icon={<User className="w-4 h-4" />}
        open={openSections.has('profile')}
        onToggle={toggleSection}
      >
        <label className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-3">
          <span className="text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap">
            Athlete Name
          </span>
          <input
            type="text"
            value={settings.athleteName || ''}
            maxLength={28}
            onChange={(e) =>
              onUpdateSettings((prev) => ({
                ...prev,
                athleteName: e.target.value,
              }))
            }
            className="w-40 h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-right font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              Weight ({settings.unit})
            </span>
            <input
              type="number"
              step="0.5"
              min={30}
              value={toDisplayWeight(settings.bodyweightKg || 78, settings.unit)}
              onChange={(e) => {
                const val = Math.max(30, parseFloat(e.target.value) || 78);
                onUpdateSettings((prev) => ({
                  ...prev,
                  bodyweightKg: fromDisplayWeight(val, settings.unit),
                }));
              }}
              className="w-16 h-8 px-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-tabular text-xs text-right text-[var(--text-primary)] focus:outline-none"
            />
          </label>

          <label className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              Height (cm)
            </span>
            <input
              type="number"
              min={120}
              max={230}
              value={settings.heightCm || 176}
              onChange={(e) => {
                const val = Math.max(120, Math.min(230, parseInt(e.target.value, 10) || 176));
                onUpdateSettings((prev) => ({
                  ...prev,
                  heightCm: val,
                }));
              }}
              className="w-16 h-8 px-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-tabular text-xs text-right text-[var(--text-primary)] focus:outline-none"
            />
          </label>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-[var(--text-secondary)]">Training Goal</div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'hypertrophy', label: 'Hypertrophy' },
                { id: 'strength', label: 'Strength' },
                { id: 'fat_loss', label: 'Lean Cut' },
                { id: 'athletic', label: 'Athletic' },
              ] as { id: TrainingGoal; label: string }[]
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onUpdateSettings((prev) => ({ ...prev, trainingGoal: g.id }))}
                className={`h-9 px-3 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                  settings.trainingGoal === g.id
                    ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-[var(--text-secondary)]">Experience</div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'beginner', label: 'Beginner' },
                { id: 'intermediate', label: 'Intermediate' },
                { id: 'advanced', label: 'Advanced' },
              ] as { id: ExperienceLevel; label: string }[]
            ).map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                onClick={() => onUpdateSettings((prev) => ({ ...prev, experienceLevel: lvl.id }))}
                className={`h-9 px-2 rounded-xl border text-[11px] font-medium cursor-pointer transition-colors ${
                  settings.experienceLevel === lvl.id
                    ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                }`}
              >
                {lvl.label}
              </button>
            ))}
          </div>
        </div>
      </CollapsibleSectionCard>

      {/* 2. Training Equipment & Dumbbells */}
      <CollapsibleSectionCard
        id="equipment"
        title="Training Equipment & Dumbbells"
        summary={equipModeSummary}
        icon={<Dumbbell className="w-4 h-4" />}
        open={openSections.has('equipment')}
        onToggle={toggleSection}
      >
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'dumbbell_barbell', label: 'DB + Barbell' },
              { id: 'plate', label: 'Plates Only' },
              { id: 'all', label: 'All Iron' },
            ] as { id: EquipmentMode; label: string }[]
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setEquipmentMode(m.id)}
              className={`h-10 px-2 rounded-xl border text-[11px] font-medium truncate whitespace-nowrap transition-colors cursor-pointer ${
                settings.equipmentMode === m.id
                  ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Default Single Plate Weight */}
        <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[var(--text-primary)]">
              Plates-Only Default Plate
            </span>
            <span className="font-mono-tabular text-[var(--text-muted)]">
              {formatWeight(settings.selectedPlateWeightKg, settings.unit)}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {SINGLE_PLATE_CHOICES_KG.map((wKg) => {
              const active = Math.abs(settings.selectedPlateWeightKg - wKg) < 0.2;
              return (
                <button
                  key={wKg}
                  type="button"
                  onClick={() =>
                    onUpdateSettings((prev) => ({
                      ...prev,
                      selectedPlateWeightKg: wKg,
                    }))
                  }
                  className={`h-9 rounded-lg border font-mono-tabular text-[11px] transition-colors cursor-pointer ${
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

        {/* Default Dumbbell Weight */}
        <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[var(--text-primary)]">
              Default Dumbbell Weight
            </span>
            <span className="font-mono-tabular text-[var(--text-muted)]">
              {formatWeight(settings.selectedDumbbellWeightKg, settings.unit)}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {STANDARD_DUMBBELLS_KG.slice(0, 12).map((wKg) => {
              const active = Math.abs(settings.selectedDumbbellWeightKg - wKg) < 0.2;
              return (
                <button
                  key={wKg}
                  type="button"
                  onClick={() =>
                    onUpdateSettings((prev) => ({
                      ...prev,
                      selectedDumbbellWeightKg: wKg,
                    }))
                  }
                  className={`h-9 rounded-lg border font-mono-tabular text-[11px] transition-colors cursor-pointer ${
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

        {/* Available Dumbbell Pairs */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            Available Dumbbell Rack
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {STANDARD_DUMBBELLS_KG.map((wKg) => {
              const active = settings.equipment.availableDumbbellsKg.includes(wKg);
              const disp = toDisplayWeight(wKg, settings.unit);
              return (
                <button
                  key={wKg}
                  type="button"
                  onClick={() => toggleDumbbell(wKg)}
                  className={`h-9 px-1.5 rounded-lg border font-mono-tabular text-[11px] whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                  }`}
                >
                  {disp} {settings.unit}
                </button>
              );
            })}
          </div>
        </div>
      </CollapsibleSectionCard>

      {/* 3. Barbell & Plate Pairs Inventory */}
      <CollapsibleSectionCard
        id="barbell"
        title="Barbell & Plate Pairs"
        summary={
          settings.equipment.hasBarbell
            ? `Bar ${formatWeight(settings.equipment.barbellWeightKg, settings.unit)} · ${totalPlatePairs} pairs`
            : 'Barbell disabled'
        }
        icon={<Wrench className="w-4 h-4" />}
        open={openSections.has('barbell')}
        onToggle={toggleSection}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--text-secondary)]">Barbell Available</span>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings((prev) => ({
                ...prev,
                equipment: { ...prev.equipment, hasBarbell: !prev.equipment.hasBarbell },
              }))
            }
            className={`h-8 px-3 rounded-lg text-xs font-medium border whitespace-nowrap cursor-pointer ${
              settings.equipment.hasBarbell
                ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] border-[var(--accent-bg)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
            }`}
          >
            {settings.equipment.hasBarbell ? 'Active' : 'Off'}
          </button>
        </div>

        {settings.equipment.hasBarbell && (
          <div className="space-y-2.5">
            <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-4">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Barbell Weight ({settings.unit})
              </span>
              <input
                type="number"
                step="0.5"
                min={5}
                value={toDisplayWeight(settings.equipment.barbellWeightKg, settings.unit)}
                onChange={(e) => {
                  const val = Math.max(5, parseFloat(e.target.value) || 20);
                  onUpdateSettings((prev) => ({
                    ...prev,
                    equipment: {
                      ...prev.equipment,
                      barbellWeightKg: fromDisplayWeight(val, settings.unit),
                    },
                  }));
                }}
                className="w-20 h-8 px-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-tabular text-xs text-right text-[var(--text-primary)] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {STANDARD_PLATES_KG.map((plateKey) => {
                const pairs = settings.equipment.platePairsKg[plateKey] || 0;
                const dispWeight = toDisplayWeight(parseFloat(plateKey), settings.unit);
                return (
                  <div
                    key={plateKey}
                    className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)]">
                        {dispWeight} {settings.unit}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {pairs} {pairs === 1 ? 'pair' : 'pairs'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Decrease ${dispWeight} plate pairs`}
                        onClick={() => adjustPlatePairs(plateKey, -1)}
                        className="w-7 h-7 rounded-md border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Increase ${dispWeight} plate pairs`}
                        onClick={() => adjustPlatePairs(plateKey, 1)}
                        className="w-7 h-7 rounded-md border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CollapsibleSectionCard>

      {/* 4. Split, Schedule & Timers */}
      <CollapsibleSectionCard
        id="schedule"
        title="Split, Volume & Rest Timers"
        summary={`${splitSummaryLabel} · ${settings.weeklySessionGoal}d/wk · ${settings.dailyVolumePreset || 'balanced'} · ${settings.defaultRestSeconds || 90}s`}
        icon={<Calendar className="w-4 h-4" />}
        open={openSections.has('schedule')}
        onToggle={toggleSection}
      >
        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-[var(--text-secondary)]">Training Split</div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'push_pull_legs', label: 'PPL' },
                { id: 'upper_lower', label: 'Upper/Lower' },
                { id: 'full_body', label: 'Full Body' },
              ] as const
            ).map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => setSplit(sp.id)}
                className={`h-9 px-2 rounded-xl border text-[11px] font-medium whitespace-nowrap truncate transition-colors cursor-pointer ${
                  settings.splitType === sp.id
                    ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                }`}
              >
                {sp.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            Weekly Session Goal
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  weeklySessionGoal: Math.max(1, prev.weeklySessionGoal - 1),
                }))
              }
              className="w-7 h-7 rounded-md border border-[var(--border-hairline)] flex items-center justify-center cursor-pointer"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="font-mono-tabular text-xs font-semibold w-8 text-center">
              {settings.weeklySessionGoal} d
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  weeklySessionGoal: Math.min(7, prev.weeklySessionGoal + 1),
                }))
              }
              className="w-7 h-7 rounded-md border border-[var(--border-hairline)] flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-[var(--text-secondary)]">
            Daily Set Volume
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'express', label: 'Express · 2 sets' },
                { id: 'balanced', label: 'Balanced · 3 sets' },
                { id: 'volume', label: 'Volume · 4 sets' },
              ] as const
            ).map((vp) => (
              <button
                key={vp.id}
                type="button"
                onClick={() =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    dailyVolumePreset: vp.id,
                  }))
                }
                className={`h-9 px-2 rounded-xl border text-[11px] font-medium whitespace-nowrap truncate transition-colors cursor-pointer ${
                  (settings.dailyVolumePreset || 'balanced') === vp.id
                    ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                }`}
              >
                {vp.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-[var(--text-secondary)]">
            Default Rest Timer
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {([45, 60, 90, 120] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    defaultRestSeconds: sec,
                  }))
                }
                className={`h-9 rounded-xl border font-mono-tabular text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  (settings.defaultRestSeconds || 90) === sec
                    ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>
      </CollapsibleSectionCard>

      {/* 5. Appearance, Theme & Sensory */}
      <CollapsibleSectionCard
        id="appearance"
        title="Appearance, Units & Sensory"
        summary={`${settings.theme === 'obsidian' ? 'Black' : 'Light'} · ${settings.unit.toUpperCase()} · Haptics ${settings.hapticsEnabled ? 'ON' : 'OFF'}`}
        icon={<Palette className="w-4 h-4" />}
        open={openSections.has('appearance')}
        onToggle={toggleSection}
      >
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onUpdateSettings((prev) => ({ ...prev, theme: 'obsidian' }))}
            className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
              settings.theme === 'obsidian'
                ? 'border-[var(--text-primary)] ring-1 ring-[var(--text-primary)] bg-[var(--bg-surface-elevated)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="w-5 h-5 rounded-full bg-[#050505] border border-white/25 flex items-center justify-center">
                <span className="w-2 h-2 rounded-full bg-white" />
              </span>
              <span className="font-mono-tabular text-[10px] text-[var(--text-muted)]">
                {settings.theme === 'obsidian' ? 'ACTIVE' : 'SELECT'}
              </span>
            </div>
            <div className="text-xs font-semibold text-[var(--text-primary)]">Black Theme</div>
          </button>

          <button
            type="button"
            onClick={() => onUpdateSettings((prev) => ({ ...prev, theme: 'paper' }))}
            className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
              settings.theme === 'paper'
                ? 'border-[var(--text-primary)] ring-1 ring-[var(--text-primary)] bg-[var(--bg-surface-elevated)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="w-5 h-5 rounded-full bg-[#f6f6f4] border border-black/20 flex items-center justify-center">
                <span className="w-2 h-2 rounded-full bg-[#070707]" />
              </span>
              <span className="font-mono-tabular text-[10px] text-[var(--text-muted)]">
                {settings.theme === 'paper' ? 'ACTIVE' : 'SELECT'}
              </span>
            </div>
            <div className="text-xs font-semibold text-[var(--text-primary)]">Light Theme</div>
          </button>
        </div>

        <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--text-secondary)]">Weight Unit</span>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            {(['kg', 'lb'] as WeightUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUnit(u)}
                className={`px-3 py-1 rounded-md text-xs font-mono-tabular uppercase cursor-pointer ${
                  settings.unit === u
                    ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() =>
              onUpdateSettings((prev) => ({ ...prev, hapticsEnabled: !prev.hapticsEnabled }))
            }
            className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2 cursor-pointer"
          >
            <span className="text-xs font-medium text-[var(--text-secondary)]">Haptics</span>
            <span className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)]">
              {settings.hapticsEnabled ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
            }
            className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2 cursor-pointer"
          >
            <span className="text-xs font-medium text-[var(--text-secondary)]">Audio</span>
            <span className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)]">
              {settings.soundEnabled ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateSettings((prev) => ({ ...prev, recoveryMode: !prev.recoveryMode }))
            }
            className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2 cursor-pointer"
          >
            <span className="text-xs font-medium text-[var(--text-primary)] truncate">
              Recovery Mode
            </span>
            <span className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)]">
              {settings.recoveryMode ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateSettings((prev) => ({
                ...prev,
                carbCyclingEnabled: !prev.carbCyclingEnabled,
              }))
            }
            className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2 cursor-pointer"
          >
            <span className="text-xs font-medium text-[var(--text-primary)] truncate">
              Carb Cycling
            </span>
            <span className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)]">
              {settings.carbCyclingEnabled ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>
      </CollapsibleSectionCard>

      {/* 6. Macro & Hydration Targets */}
      <CollapsibleSectionCard
        id="nutrition"
        title="Macro & Hydration Targets"
        summary={`${settings.nutritionTargets.calories} kcal · ${settings.nutritionTargets.protein}g P · ${(settings.nutritionTargets.waterMl / 1000).toFixed(1)}L`}
        icon={<Flame className="w-4 h-4" />}
        open={openSections.has('nutrition')}
        onToggle={toggleSection}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-[var(--text-muted)]">
            Customize daily energy or auto-calculate
          </span>
          <button
            type="button"
            onClick={autoCalculateMacrosFromProfile}
            className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3 h-3" />
            <span>Auto-Calc</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { key: 'calories', label: 'Calories' },
              { key: 'protein', label: 'Protein (g)' },
              { key: 'carbs', label: 'Carbs (g)' },
              { key: 'fat', label: 'Fat (g)' },
              { key: 'waterMl', label: 'Water (ml)' },
            ] as const
          ).map((item) => (
            <label
              key={item.key}
              className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex flex-col gap-1"
            >
              <span className="text-[10px] text-[var(--text-muted)] truncate">{item.label}</span>
              <input
                type="number"
                min={1}
                value={settings.nutritionTargets[item.key]}
                onChange={(e) => {
                  const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                  onUpdateSettings((prev) => ({
                    ...prev,
                    nutritionTargets: {
                      ...prev.nutritionTargets,
                      [item.key]: val,
                    },
                  }));
                }}
                className="w-full bg-transparent font-mono-tabular text-xs font-semibold text-[var(--text-primary)] focus:outline-none"
              />
            </label>
          ))}
        </div>
      </CollapsibleSectionCard>

      {/* 7. Setup Wizard & Data Reset */}
      <CollapsibleSectionCard
        id="reset"
        title="Onboarding & Data Reset"
        summary="Replay setup intro or restore defaults"
        icon={<SlidersHorizontal className="w-4 h-4" />}
        open={openSections.has('reset')}
        onToggle={toggleSection}
      >
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onReplayOnboarding}
            className="h-10 px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Replay Intro</span>
          </button>

          <button
            type="button"
            onClick={onResetDefaults}
            className="h-10 px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium text-[#EF4444] hover:border-[#EF4444]/50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Data</span>
          </button>
        </div>
      </CollapsibleSectionCard>
    </div>
  );
}
