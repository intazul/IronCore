import { useMemo, useState } from 'react';
import { Award, Calculator, Dumbbell, Flame, Minus, Plus } from 'lucide-react';
import { UserSettings } from '../types/fitness';
import {
  calculateE1RM,
  calculatePlateLoadout,
  formatWeight,
  fromDisplayWeight,
  getStrengthRank,
  toDisplayWeight,
} from '../utils/equipment';
import { PlateLoadoutVisual } from './PlateLoadoutVisual';

interface IronLabViewProps {
  settings: UserSettings;
}

const REP_ZONE_PERCENTAGES = [
  { reps: 1, pct: 100, zone: 'Peak 1RM' },
  { reps: 3, pct: 93, zone: 'Max Strength' },
  { reps: 5, pct: 87, zone: 'Strength' },
  { reps: 8, pct: 80, zone: 'Hypertrophy' },
  { reps: 10, pct: 75, zone: 'Hypertrophy' },
  { reps: 12, pct: 70, zone: 'Volume' },
];

export function IronLabView({ settings }: IronLabViewProps) {
  const [targetWeightKg, setTargetWeightKg] = useState(
    settings.equipmentMode === 'plate'
      ? settings.selectedPlateWeightKg || 10
      : 60
  );
  const [calcWeightKg, setCalcWeightKg] = useState(60);
  const [calcReps, setCalcReps] = useState(8);

  const stepKg = settings.unit === 'kg' ? 2.5 : fromDisplayWeight(5, 'lb');

  const plateLoadout = useMemo(
    () => calculatePlateLoadout(targetWeightKg, settings.equipment),
    [targetWeightKg, settings.equipment]
  );

  const estimated1RMKg = useMemo(
    () => calculateE1RM(calcWeightKg, calcReps),
    [calcWeightKg, calcReps]
  );

  const strengthTier = useMemo(
    () => getStrengthRank(estimated1RMKg, settings.bodyweightKg || 78, 'barbell'),
    [estimated1RMKg, settings.bodyweightKg]
  );

  const bmi = useMemo(() => {
    const hM = Math.max(1.2, (settings.heightCm || 176) / 100);
    return Math.round(((settings.bodyweightKg || 78) / (hM * hM)) * 10) / 10;
  }, [settings.heightCm, settings.bodyweightKg]);

  const leanProteinG = Math.round((settings.bodyweightKg || 78) * 2.1);

  return (
    <div className="w-full space-y-5 pb-10">
      <div className="pb-3 border-b border-[var(--border-hairline)]">
        <h1 className="font-display text-lg font-semibold text-[var(--text-primary)]">
          Iron Lab & Calculators
        </h1>
        <p className="text-[11px] text-[var(--text-muted)]">
          Precision plate loader, 1RM zone table & warm-up ramp
        </p>
      </div>

      {/* 1. Live Barbell Plate Loader */}
      <section className="rounded-2xl iron-card p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Dumbbell className="w-4 h-4 text-[var(--text-primary)]" />
            <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
              Smart Plate Loader
            </h2>
          </div>
          <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
            Bar {formatWeight(settings.equipment.barbellWeightKg || 20, settings.unit)}
          </span>
        </div>

        <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] text-[var(--text-muted)]">Target Total Load</div>
            <div className="font-mono-tabular text-lg font-semibold text-[var(--text-primary)]">
              {formatWeight(targetWeightKg, settings.unit)}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Decrease target weight"
              onClick={() =>
                setTargetWeightKg((w) =>
                  Math.max(settings.equipment.barbellWeightKg || 20, w - stepKg)
                )
              }
              className="w-9 h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-center cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Increase target weight"
              onClick={() => setTargetWeightKg((w) => Math.min(320, w + stepKg))}
              className="w-9 h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {[40, 60, 80, 100].map((presetKg) => (
            <button
              key={presetKg}
              type="button"
              onClick={() => setTargetWeightKg(presetKg)}
              className={`h-8 rounded-lg border font-mono-tabular text-[11px] cursor-pointer transition-colors ${
                Math.abs(targetWeightKg - presetKg) < 0.8
                  ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
              }`}
            >
              {formatWeight(presetKg, settings.unit)}
            </button>
          ))}
        </div>

        <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-1.5">
          <PlateLoadoutVisual
            weightKg={targetWeightKg}
            equipmentType="barbell"
            equipment={settings.equipment}
            unit={settings.unit}
          />
          {!plateLoadout.isExact && (
            <div className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
              Closest achievable with your plates:{' '}
              {formatWeight(plateLoadout.achievableWeightKg, settings.unit)}
            </div>
          )}
        </div>
      </section>

      {/* 2. 1RM & Training Zone Table */}
      <section className="rounded-2xl iron-card p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[var(--text-primary)]" />
            <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
              1RM & Rep-Max Estimator
            </h2>
          </div>
          {strengthTier.ratio > 0 && (
            <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold text-[var(--text-primary)]">
              <Award className="w-3.5 h-3.5" />
              {strengthTier.tier} · {strengthTier.ratio}× BW
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-1.5">
            <span className="text-[10px] text-[var(--text-muted)] block">Lift Weight</span>
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => setCalcWeightKg((w) => Math.max(5, w - stepKg))}
                className="w-7 h-7 rounded-md border border-[var(--border-hairline)] flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="font-mono-tabular text-sm font-semibold">
                {formatWeight(calcWeightKg, settings.unit)}
              </span>
              <button
                type="button"
                onClick={() => setCalcWeightKg((w) => Math.min(350, w + stepKg))}
                className="w-7 h-7 rounded-md border border-[var(--border-hairline)] flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-1.5">
            <span className="text-[10px] text-[var(--text-muted)] block">Completed Reps</span>
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => setCalcReps((r) => Math.max(1, r - 1))}
                className="w-7 h-7 rounded-md border border-[var(--border-hairline)] flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="font-mono-tabular text-sm font-semibold">{calcReps} reps</span>
              <button
                type="button"
                onClick={() => setCalcReps((r) => Math.min(20, r + 1))}
                className="w-7 h-7 rounded-md border border-[var(--border-hairline)] flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] flex items-center justify-between">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            Estimated 1-Rep Max
          </span>
          <span className="font-display text-xl font-bold font-mono-tabular text-[var(--text-primary)]">
            {formatWeight(estimated1RMKg, settings.unit)}
          </span>
        </div>

        {/* Rep-Max Zones */}
        <div className="grid grid-cols-3 gap-1.5">
          {REP_ZONE_PERCENTAGES.map((z) => {
            const zoneKg = Math.round((estimated1RMKg * z.pct) / 100);
            return (
              <div
                key={z.reps}
                className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-center"
              >
                <div className="text-[10px] font-mono-tabular text-[var(--text-muted)]">
                  {z.reps}RM · {z.pct}%
                </div>
                <div className="mt-0.5 font-mono-tabular text-xs font-semibold text-[var(--text-primary)]">
                  {formatWeight(zoneKg, settings.unit)}
                </div>
                <div className="text-[9px] text-[var(--text-secondary)] truncate">{z.zone}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Athlete Readiness & Body Metrics */}
      <section className="rounded-2xl iron-card p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-[var(--text-primary)]" />
          <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
            Athlete Biometrics Snapshot
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
            <div className="text-[10px] text-[var(--text-muted)]">BMI Index</div>
            <div className="mt-0.5 font-mono-tabular text-sm font-semibold text-[var(--text-primary)]">
              {bmi}
            </div>
          </div>
          <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
            <div className="text-[10px] text-[var(--text-muted)]">Daily Protein</div>
            <div className="mt-0.5 font-mono-tabular text-sm font-semibold text-[var(--text-primary)]">
              {leanProteinG}g
            </div>
          </div>
          <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
            <div className="text-[10px] text-[var(--text-muted)]">Bodyweight</div>
            <div className="mt-0.5 font-mono-tabular text-sm font-semibold text-[var(--text-primary)]">
              {toDisplayWeight(settings.bodyweightKg || 78, settings.unit)} {settings.unit}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
