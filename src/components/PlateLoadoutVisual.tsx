import { EquipmentConfig, EquipmentType, WeightUnit } from '../types/fitness';
import { calculatePlateLoadout, formatWeight, toDisplayWeight } from '../utils/equipment';

interface PlateLoadoutVisualProps {
  weightKg: number;
  equipmentType: EquipmentType;
  equipment: EquipmentConfig;
  unit: WeightUnit;
}

export function PlateLoadoutVisual({
  weightKg,
  equipmentType,
  equipment,
  unit,
}: PlateLoadoutVisualProps) {
  if (equipmentType === 'bodyweight' || weightKg <= 0) {
    return (
      <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)] font-mono-tabular">
        <span>Bodyweight Resistance</span>
      </div>
    );
  }

  if (equipmentType === 'plate') {
    return (
      <div className="flex items-center gap-2.5 text-xs text-[var(--text-secondary)]">
        <span
          className="w-4 h-4 rounded-full border-2 border-[var(--text-primary)] inline-flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          <span className="w-1 h-1 rounded-full bg-[var(--text-primary)]" />
        </span>
        <span className="font-mono-tabular">
          Single Plate: {formatWeight(weightKg, unit)}
        </span>
      </div>
    );
  }

  if (equipmentType === 'dumbbell') {
    return (
      <div className="flex items-center gap-2.5 text-xs text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1" aria-hidden="true">
          <span className="w-2 h-3.5 rounded-[1px] bg-[var(--text-primary)] inline-block" />
          <span className="w-3 h-[2px] bg-[var(--text-secondary)] inline-block" />
          <span className="w-2 h-3.5 rounded-[1px] bg-[var(--text-primary)] inline-block" />
        </span>
        <span className="font-mono-tabular">
          Pair: {formatWeight(weightKg, unit)} each hand
        </span>
      </div>
    );
  }

  const loadout = calculatePlateLoadout(weightKg, equipment);
  const perSideDisplay = loadout.perSidePlatesKg.map((p) => {
    const val = toDisplayWeight(p, unit);
    return Number.isInteger(val) ? val : val.toFixed(1);
  });

  const getPlateHeight = (plateKg: number) => {
    if (plateKg >= 20) return 'h-6 w-1.5';
    if (plateKg >= 15) return 'h-5 w-1.5';
    if (plateKg >= 10) return 'h-4.5 w-1.5';
    if (plateKg >= 5) return 'h-3.5 w-1';
    return 'h-2.5 w-1';
  };

  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
      {/* Mini Barbell Sleeve Schematic */}
      <div className="flex items-center" aria-hidden="true">
        <div className="w-4 h-[2px] bg-[var(--text-muted)]" />
        <div className="w-1 h-3 bg-[var(--text-secondary)] rounded-[1px]" />
        <div className="flex items-center gap-[2px] px-[2px]">
          {loadout.perSidePlatesKg.length === 0 ? (
            <span className="w-2 h-[2px] bg-[var(--text-muted)]" />
          ) : (
            loadout.perSidePlatesKg.map((plateKg, idx) => (
              <span
                key={`${plateKg}-${idx}`}
                className={`${getPlateHeight(plateKg)} bg-[var(--text-primary)] rounded-[1px] inline-block`}
              />
            ))
          )}
        </div>
        <div className="w-2 h-[2px] bg-[var(--text-muted)]" />
      </div>

      <span className="font-mono-tabular">
        {loadout.perSidePlatesKg.length > 0
          ? `${formatWeight(loadout.barWeightKg, unit)} bar + [${perSideDisplay.join(', ')}] / side`
          : `${formatWeight(loadout.barWeightKg, unit)} empty bar`}
      </span>
    </div>
  );
}
