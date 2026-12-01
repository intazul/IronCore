import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ContrastTheme, MuscleGroup } from '../types/fitness';
import { MUSCLE_ANATOMY_LABELS } from '../utils/equipment';

export interface BodyAnatomy2DProps {
  mode?: 'growth' | 'target';
  theme?: ContrastTheme;
  muscleGrowth?: Partial<Record<MuscleGroup, number>>;
  readinessByMuscle?: Partial<Record<MuscleGroup, number>>;
  atlasMode?: 'atlas' | 'readiness';
  activeMuscle?: MuscleGroup | 'All' | null;
  primaryMuscle?: MuscleGroup;
  secondaryMuscles?: string[];
  onSelectMuscle?: (muscle: MuscleGroup) => void;
  frameless?: boolean;
  compact?: boolean;
}

export interface MuscleShadeSpec {
  primary: string;
  light: string;
  dark: string;
  stroke: string;
}

export const MUSCLE_SHADE_PALETTE: Record<MuscleGroup, MuscleShadeSpec> = {
  Chest: {
    primary: '#E11D48',
    light: '#FDA4AF',
    dark: '#9F1239',
    stroke: '#FB7185',
  },
  Back: {
    primary: '#2563EB',
    light: '#93C5FD',
    dark: '#1E40AF',
    stroke: '#60A5FA',
  },
  Shoulders: {
    primary: '#F59E0B',
    light: '#FDE68A',
    dark: '#B45309',
    stroke: '#FBBF24',
  },
  Biceps: {
    primary: '#F97316',
    light: '#FDBA74',
    dark: '#C2410C',
    stroke: '#FB923C',
  },
  Triceps: {
    primary: '#6366F1',
    light: '#C7D2FE',
    dark: '#4338CA',
    stroke: '#818CF8',
  },
  Forearms: {
    primary: '#06B6D4',
    light: '#A5F3FC',
    dark: '#0E7490',
    stroke: '#22D3EE',
  },
  Core: {
    primary: '#10B981',
    light: '#A7F3D0',
    dark: '#047857',
    stroke: '#34D399',
  },
  Glutes: {
    primary: '#A855F7',
    light: '#E9D5FF',
    dark: '#7E22CE',
    stroke: '#C084FC',
  },
  Quads: {
    primary: '#EF4444',
    light: '#FECACA',
    dark: '#B91C1C',
    stroke: '#F87171',
  },
  Hamstrings: {
    primary: '#EC4899',
    light: '#FBCFE8',
    dark: '#BE185D',
    stroke: '#F472B6',
  },
  Calves: {
    primary: '#14B8A6',
    light: '#99F6E4',
    dark: '#0F766E',
    stroke: '#2DD4BF',
  },
};

const ALL_PALETTE_ENTRIES = Object.entries(MUSCLE_SHADE_PALETTE) as [
  MuscleGroup,
  MuscleShadeSpec,
][];

const FRONT_IMG = '/src/assets/images/anatomy_front_2d_1796095144155.jpg';
const BACK_IMG = '/src/assets/images/anatomy_back_2d_1796095145165.jpg';

const BACK_PREFERRED_MUSCLES: MuscleGroup[] = [
  'Back',
  'Triceps',
  'Glutes',
  'Hamstrings',
  'Calves',
];

export function resolveSecondaryMuscleGroups(secondaryNames: string[] = []): MuscleGroup[] {
  const matched = new Set<MuscleGroup>();
  for (const name of secondaryNames) {
    const lower = name.toLowerCase();
    if (lower.includes('pec') || lower.includes('chest')) matched.add('Chest');
    if (
      lower.includes('lat') ||
      lower.includes('trap') ||
      lower.includes('rhomboid') ||
      lower.includes('erector') ||
      lower.includes('back') ||
      lower.includes('thoracic') ||
      lower.includes('serratus')
    ) {
      matched.add('Back');
    }
    if (lower.includes('delt') || lower.includes('shoulder') || lower.includes('rotator')) {
      matched.add('Shoulders');
    }
    if (lower.includes('bicep') || lower.includes('brachialis')) matched.add('Biceps');
    if (lower.includes('tricep') || lower.includes('anconeus')) matched.add('Triceps');
    if (
      lower.includes('forearm') ||
      lower.includes('brachioradialis') ||
      lower.includes('grip') ||
      lower.includes('wrist')
    ) {
      matched.add('Forearms');
    }
    if (
      lower.includes('core') ||
      lower.includes('oblique') ||
      lower.includes('abdomin') ||
      lower.includes('transverse')
    ) {
      matched.add('Core');
    }
    if (lower.includes('glute')) matched.add('Glutes');
    if (lower.includes('quad') || lower.includes('adductor') || lower.includes('vastus')) {
      matched.add('Quads');
    }
    if (lower.includes('hamstring') || lower.includes('femoris') || lower.includes('posterior')) {
      matched.add('Hamstrings');
    }
    if (lower.includes('calf') || lower.includes('soleus') || lower.includes('ankle')) {
      matched.add('Calves');
    }
  }
  return Array.from(matched);
}

interface MuscleCalloutDef {
  id: string;
  particularLabel: string;
  muscle: MuscleGroup;
  side: 'left' | 'right';
  anchor: [number, number];
  knee: [number, number];
  labelPos: [number, number];
}

interface MuscleRegionDef {
  muscle: MuscleGroup;
  paths: string[];
  fiberLines?: string[];
}

const FRONT_REGIONS: MuscleRegionDef[] = [
  {
    muscle: 'Shoulders',
    paths: [
      'M 119 88 C 104 90, 96 102, 98 118 C 101 124, 108 123, 113 114 C 117 106, 120 96, 119 88 Z',
      'M 181 88 C 196 90, 204 102, 202 118 C 199 124, 192 123, 187 114 C 183 106, 180 96, 181 88 Z',
    ],
    fiberLines: [
      'M 114 94 C 107 100, 103 109, 102 118',
      'M 186 94 C 193 100, 197 109, 198 118',
    ],
  },
  {
    muscle: 'Chest',
    paths: [
      'M 149 94 C 138 93, 122 91, 115 96 C 113 107, 117 122, 128 127 C 138 130, 146 125, 149 117 Z',
      'M 151 94 C 162 93, 178 91, 185 96 C 187 107, 183 122, 172 127 C 162 130, 154 125, 151 117 Z',
    ],
    fiberLines: [
      'M 147 104 C 136 104, 124 106, 117 110',
      'M 153 104 C 164 104, 176 106, 183 110',
    ],
  },
  {
    muscle: 'Biceps',
    paths: [
      'M 112 117 C 103 119, 97 131, 96 147 C 96 155, 101 159, 106 156 C 111 150, 114 134, 112 117 Z',
      'M 188 117 C 197 119, 203 131, 204 147 C 204 155, 199 159, 194 156 C 189 150, 186 134, 188 117 Z',
    ],
  },
  {
    muscle: 'Forearms',
    paths: [
      'M 103 157 C 96 158, 90 168, 86 183 C 84 194, 84 201, 89 202 C 94 201, 98 189, 103 174 C 106 166, 106 159, 103 157 Z',
      'M 197 157 C 204 158, 210 168, 214 183 C 216 194, 216 201, 211 202 C 206 201, 202 189, 197 174 C 194 166, 194 159, 197 157 Z',
    ],
  },
  {
    muscle: 'Core',
    paths: [
      'M 134 128 C 142 125, 158 125, 166 128 L 165 186 C 162 206, 156 218, 150 220 C 144 218, 138 206, 135 186 Z',
      'M 121 130 C 127 129, 132 132, 134 141 L 135 191 C 131 195, 124 193, 121 181 C 119 166, 119 143, 121 130 Z',
      'M 179 130 C 173 129, 168 132, 166 141 L 165 191 C 169 195, 176 193, 179 181 C 181 166, 181 143, 179 130 Z',
    ],
    fiberLines: [
      'M 150 130 L 150 212',
      'M 136 144 L 164 144',
      'M 136 161 L 164 161',
      'M 136 178 L 164 178',
    ],
  },
  {
    muscle: 'Quads',
    paths: [
      'M 122 203 C 114 217, 111 245, 116 270 C 120 284, 127 289, 135 288 C 143 286, 146 271, 147 251 C 148 231, 143 213, 122 203 Z',
      'M 178 203 C 186 217, 189 245, 184 270 C 180 284, 173 289, 165 288 C 157 286, 154 271, 153 251 C 152 231, 157 213, 178 203 Z',
    ],
    fiberLines: [
      'M 126 214 C 127 238, 130 264, 134 282',
      'M 174 214 C 173 238, 170 264, 166 282',
    ],
  },
  {
    muscle: 'Calves',
    paths: [
      'M 119 303 C 115 317, 116 337, 122 353 C 126 360, 133 360, 136 351 C 140 337, 141 317, 137 303 Z',
      'M 181 303 C 185 317, 184 337, 178 353 C 174 360, 167 360, 164 351 C 160 337, 159 317, 163 303 Z',
    ],
  },
];

const BACK_REGIONS: MuscleRegionDef[] = [
  {
    muscle: 'Shoulders',
    paths: [
      'M 115 80 C 100 82, 92 94, 94 110 C 97 115, 106 113, 112 104 C 116 95, 118 86, 115 80 Z',
      'M 185 80 C 200 82, 208 94, 206 110 C 203 115, 194 113, 188 104 C 184 95, 182 86, 185 80 Z',
    ],
  },
  {
    muscle: 'Back',
    paths: [
      'M 136 64 C 144 61, 156 61, 164 64 L 184 81 C 185 95, 182 113, 176 131 C 170 150, 163 165, 150 173 C 137 165, 130 150, 124 131 C 118 113, 115 95, 116 81 Z',
      'M 116 94 C 109 103, 107 119, 114 137 C 120 153, 131 167, 146 171 L 146 121 Z',
      'M 184 94 C 191 103, 193 119, 186 137 C 180 153, 169 167, 154 171 L 154 121 Z',
    ],
    fiberLines: [
      'M 150 67 L 150 168',
      'M 122 104 C 132 112, 141 118, 148 124',
      'M 178 104 C 168 112, 159 118, 152 124',
    ],
  },
  {
    muscle: 'Triceps',
    paths: [
      'M 107 109 C 96 112, 89 126, 86 142 C 85 150, 90 154, 96 150 C 102 143, 107 126, 107 109 Z',
      'M 193 109 C 204 112, 211 126, 214 142 C 215 150, 210 154, 204 150 C 198 143, 193 126, 193 109 Z',
    ],
  },
  {
    muscle: 'Forearms',
    paths: [
      'M 92 151 C 85 153, 78 165, 73 181 C 70 191, 70 198, 76 199 C 81 197, 86 185, 91 170 C 94 161, 95 154, 92 151 Z',
      'M 208 151 C 215 153, 222 165, 227 181 C 230 191, 230 198, 224 199 C 219 197, 214 185, 209 170 C 206 161, 205 154, 208 151 Z',
    ],
  },
  {
    muscle: 'Glutes',
    paths: [
      'M 122 177 C 115 187, 114 207, 120 219 C 128 226, 144 225, 149 215 L 149 185 C 141 179, 130 175, 122 177 Z',
      'M 178 177 C 185 187, 186 207, 180 219 C 172 226, 156 225, 151 215 L 151 185 C 159 179, 170 175, 178 177 Z',
    ],
  },
  {
    muscle: 'Hamstrings',
    paths: [
      'M 118 221 C 114 237, 115 263, 122 283 C 127 290, 138 290, 143 281 C 148 264, 148 241, 146 223 Z',
      'M 182 221 C 186 237, 185 263, 178 283 C 173 290, 162 290, 157 281 C 152 264, 152 241, 154 223 Z',
    ],
    fiberLines: [
      'M 132 227 C 133 246, 132 266, 130 282',
      'M 168 227 C 167 246, 168 266, 170 282',
    ],
  },
  {
    muscle: 'Calves',
    paths: [
      'M 122 293 C 116 307, 116 328, 122 345 C 126 354, 134 354, 138 344 C 142 328, 142 307, 137 293 Z',
      'M 178 293 C 184 307, 184 328, 178 345 C 174 354, 166 354, 162 344 C 158 328, 158 307, 163 293 Z',
    ],
  },
];

// 10 particular anatomical sub-muscle callouts on Front view (5 left, 5 right)
const FRONT_CALLOUTS: MuscleCalloutDef[] = [
  { id: 'f-ant-delt', particularLabel: 'Ant. Deltoid', muscle: 'Shoulders', side: 'left', anchor: [106, 102], knee: [72, 78], labelPos: [38, 78] },
  { id: 'f-biceps', particularLabel: 'Biceps Brachii', muscle: 'Biceps', side: 'left', anchor: [102, 138], knee: [66, 136], labelPos: [38, 136] },
  { id: 'f-brachio', particularLabel: 'Brachioradialis', muscle: 'Forearms', side: 'left', anchor: [91, 182], knee: [64, 188], labelPos: [38, 188] },
  { id: 'f-rectus-fem', particularLabel: 'Rectus Femoris', muscle: 'Quads', side: 'left', anchor: [126, 238], knee: [72, 246], labelPos: [38, 246] },
  { id: 'f-vmo', particularLabel: 'Vastus Medialis', muscle: 'Quads', side: 'left', anchor: [136, 272], knee: [76, 312], labelPos: [38, 312] },

  { id: 'f-sternal-pec', particularLabel: 'Sternal Pecs', muscle: 'Chest', side: 'right', anchor: [168, 108], knee: [228, 96], labelPos: [262, 96] },
  { id: 'f-rectus-abd', particularLabel: 'Rectus Abdominis', muscle: 'Core', side: 'right', anchor: [152, 152], knee: [228, 152], labelPos: [262, 152] },
  { id: 'f-obliques', particularLabel: 'Ext. Obliques', muscle: 'Core', side: 'right', anchor: [174, 178], knee: [228, 206], labelPos: [262, 206] },
  { id: 'f-vastus-lat', particularLabel: 'Vastus Lateralis', muscle: 'Quads', side: 'right', anchor: [182, 246], knee: [228, 262], labelPos: [262, 262] },
  { id: 'f-tibialis', particularLabel: 'Tibialis / Calf', muscle: 'Calves', side: 'right', anchor: [171, 326], knee: [228, 328], labelPos: [262, 328] },
];

// 10 particular anatomical sub-muscle callouts on Back view (5 left, 5 right)
const BACK_CALLOUTS: MuscleCalloutDef[] = [
  { id: 'b-post-delt', particularLabel: 'Post. Deltoid', muscle: 'Shoulders', side: 'left', anchor: [102, 95], knee: [70, 78], labelPos: [38, 78] },
  { id: 'b-triceps', particularLabel: 'Triceps Long Hd', muscle: 'Triceps', side: 'left', anchor: [94, 130], knee: [66, 134], labelPos: [38, 134] },
  { id: 'b-extensors', particularLabel: 'Wrist Extensors', muscle: 'Forearms', side: 'left', anchor: [79, 176], knee: [60, 188], labelPos: [38, 188] },
  { id: 'b-biceps-fem', particularLabel: 'Biceps Femoris', muscle: 'Hamstrings', side: 'left', anchor: [124, 250], knee: [74, 252], labelPos: [38, 252] },
  { id: 'b-soleus', particularLabel: 'Soleus', muscle: 'Calves', side: 'left', anchor: [128, 336], knee: [76, 328], labelPos: [38, 328] },

  { id: 'b-upper-traps', particularLabel: 'Upper Trapezius', muscle: 'Back', side: 'right', anchor: [156, 74], knee: [228, 78], labelPos: [262, 78] },
  { id: 'b-lats', particularLabel: 'Latissimus Dorsi', muscle: 'Back', side: 'right', anchor: [174, 128], knee: [228, 134], labelPos: [262, 134] },
  { id: 'b-glute-max', particularLabel: 'Gluteus Maximus', muscle: 'Glutes', side: 'right', anchor: [168, 198], knee: [228, 198], labelPos: [262, 198] },
  { id: 'b-semitend', particularLabel: 'Semitendinosus', muscle: 'Hamstrings', side: 'right', anchor: [166, 256], knee: [228, 260], labelPos: [262, 260] },
  { id: 'b-gastroc', particularLabel: 'Gastrocnemius', muscle: 'Calves', side: 'right', anchor: [172, 314], knee: [228, 322], labelPos: [262, 322] },
];

function getReadinessColor(score: number): { fill: string; stroke: string } {
  if (score >= 90) return { fill: '#10B981', stroke: '#34D399' };
  if (score >= 76) return { fill: '#F59E0B', stroke: '#FBBF24' };
  return { fill: '#EF4444', stroke: '#F87171' };
}

export function BodyAnatomy2D({
  mode = 'growth',
  theme = 'obsidian',
  muscleGrowth = {},
  readinessByMuscle = {},
  atlasMode = 'atlas',
  activeMuscle = null,
  primaryMuscle,
  secondaryMuscles = [],
  onSelectMuscle,
  frameless = false,
  compact = false,
}: BodyAnatomy2DProps) {
  const initialSide: 'front' | 'back' =
    primaryMuscle && BACK_PREFERRED_MUSCLES.includes(primaryMuscle)
      ? 'back'
      : activeMuscle && activeMuscle !== 'All' && BACK_PREFERRED_MUSCLES.includes(activeMuscle)
        ? 'back'
        : 'front';

  const [side, setSide] = useState<'front' | 'back'>(initialSide);
  const [hoveredMuscle, setHoveredMuscle] = useState<MuscleGroup | null>(null);
  const [hoveredCalloutId, setHoveredCalloutId] = useState<string | null>(null);

  useEffect(() => {
    if (primaryMuscle) {
      setSide(BACK_PREFERRED_MUSCLES.includes(primaryMuscle) ? 'back' : 'front');
    }
  }, [primaryMuscle]);

  useEffect(() => {
    if (activeMuscle && activeMuscle !== 'All') {
      setSide(BACK_PREFERRED_MUSCLES.includes(activeMuscle) ? 'back' : 'front');
    }
  }, [activeMuscle]);

  const secondarySet = useMemo(
    () => new Set(resolveSecondaryMuscleGroups(secondaryMuscles)),
    [secondaryMuscles]
  );

  const regions = side === 'front' ? FRONT_REGIONS : BACK_REGIONS;
  const callouts = side === 'front' ? FRONT_CALLOUTS : BACK_CALLOUTS;
  const isPaper = theme === 'paper';
  const displayedMuscle =
    hoveredMuscle ||
    (activeMuscle && activeMuscle !== 'All' ? activeMuscle : primaryMuscle || null);

  const hoveredCalloutObj = hoveredCalloutId
    ? callouts.find((c) => c.id === hoveredCalloutId) || null
    : null;

  const activeAccentShade = displayedMuscle ? MUSCLE_SHADE_PALETTE[displayedMuscle] : null;
  const hasActiveFocus = Boolean(
    hoveredMuscle || (activeMuscle && activeMuscle !== 'All')
  );

  const getRegionStyle = (muscle: MuscleGroup) => {
    const shade = MUSCLE_SHADE_PALETTE[muscle];
    const readiness = readinessByMuscle[muscle] ?? 95;
    const isReadinessView = atlasMode === 'readiness';
    const readyColor = getReadinessColor(readiness);

    const gradId = isReadinessView
      ? readyColor.fill
      : `url(#muscle-grad-${muscle})`;
    const isHovered = hoveredMuscle === muscle;
    const isSelected = activeMuscle && activeMuscle !== 'All' && activeMuscle === muscle;

    if (mode === 'target') {
      const isPrimary = primaryMuscle === muscle;
      const isSecondary = !isPrimary && secondarySet.has(muscle);

      if (isPrimary) {
        return {
          fill: gradId,
          fillOpacity: 0.72,
          stroke: shade.light,
          strokeOpacity: 0.95,
          strokeWidth: 1.75,
          isHighlighted: true,
        };
      }
      if (isSecondary) {
        return {
          fill: gradId,
          fillOpacity: 0.34,
          stroke: shade.stroke,
          strokeOpacity: 0.72,
          strokeWidth: 1.1,
          isHighlighted: false,
        };
      }
      return {
        fill: gradId,
        fillOpacity: 0.08,
        stroke: shade.stroke,
        strokeOpacity: 0.2,
        strokeWidth: 0.6,
        isHighlighted: false,
      };
    }

    const g = muscleGrowth[muscle] ?? 0.14;
    if (isHovered || isSelected) {
      return {
        fill: gradId,
        fillOpacity: isPaper ? 0.74 : 0.78,
        stroke: isReadinessView
          ? readyColor.stroke
          : isPaper
            ? shade.dark
            : shade.light,
        strokeOpacity: 0.98,
        strokeWidth: 1.8,
        isHighlighted: true,
      };
    }

    const baseOpacity = hasActiveFocus
      ? isPaper
        ? 0.22
        : 0.25
      : isReadinessView
        ? 0.48
        : Math.max(0.42, Math.min(0.62, 0.4 + (g - 0.12) * 0.26));

    return {
      fill: gradId,
      fillOpacity: baseOpacity,
      stroke: isReadinessView
        ? readyColor.stroke
        : isPaper
          ? shade.dark
          : shade.stroke,
      strokeOpacity: hasActiveFocus ? 0.32 : isPaper ? 0.56 : 0.68,
      strokeWidth: 0.95,
      isHighlighted: false,
    };
  };

  const containerHeight = compact ? 'h-[268px]' : 'h-[430px]';
  const wrapperClass = frameless
    ? `relative w-full ${containerHeight} flex flex-col items-center justify-between select-none`
    : `relative w-full ${containerHeight} rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col items-center justify-between select-none`;

  return (
    <div className={wrapperClass}>
      {/* Active / Hovered Muscle Label + Front/Back Switch */}
      <div
        className={`w-full flex items-center justify-between gap-2 shrink-0 z-10 ${
          frameless ? 'px-4' : 'px-3.5 pt-3'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-1 h-7 rounded-full shrink-0 transition-all duration-300"
            style={{
              background: activeAccentShade
                ? `linear-gradient(180deg, ${activeAccentShade.light}, ${activeAccentShade.primary})`
                : 'linear-gradient(180deg, #E11D48, #F59E0B, #10B981, #2563EB)',
            }}
          />
          <div className="min-w-0">
            {displayedMuscle ? (
              <>
                <div className="font-display text-sm font-semibold tracking-wide text-[var(--text-primary)] truncate whitespace-nowrap">
                  {hoveredCalloutObj
                    ? `${hoveredCalloutObj.particularLabel} · ${displayedMuscle}`
                    : displayedMuscle}
                  {atlasMode === 'readiness' && readinessByMuscle[displayedMuscle] !== undefined
                    ? ` · ${readinessByMuscle[displayedMuscle]}%`
                    : ''}
                </div>
                <div className="text-[10px] font-mono-tabular text-[var(--text-muted)] truncate whitespace-nowrap">
                  {MUSCLE_ANATOMY_LABELS[displayedMuscle]}
                </div>
              </>
            ) : (
              <>
                <div className="font-display text-sm font-semibold tracking-wide text-[var(--text-primary)] whitespace-nowrap">
                  {atlasMode === 'readiness' ? 'Recovery Heat' : 'Anatomy Atlas'}
                </div>
                <div className="text-[10px] font-mono-tabular text-[var(--text-muted)] whitespace-nowrap">
                  Tap any muscle or particular label
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-0.5 p-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--surface-specular)] shrink-0">
            {(['front', 'back'] as const).map((view) => {
              const active = side === view;
              return (
                <button
                  key={view}
                  type="button"
                  onClick={() => setSide(view)}
                  className={`h-6.5 px-2.5 rounded-lg text-[10px] font-mono-tabular uppercase tracking-[0.12em] transition-all duration-200 cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {view}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Edge-to-Edge Seamless 2D Anatomical Plate with Crisp Particular Callouts */}
      <div className="relative flex-1 w-full min-h-0 flex items-center justify-center">
        <div className="relative h-full aspect-[412/400] max-w-full flex items-center justify-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={side}
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.985 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-full h-full"
            >
              {/* Centered 300x400 Image aligned 1:1 with SVG coordinates x=0..300 inside -56..356 */}
              <img
                src={side === 'front' ? FRONT_IMG : BACK_IMG}
                alt={
                  side === 'front'
                    ? 'Anterior human muscle anatomy'
                    : 'Posterior human muscle anatomy'
                }
                referrerPolicy="no-referrer"
                draggable={false}
                style={{
                  left: '13.5922%',
                  width: '72.8155%',
                  filter: isPaper
                    ? 'invert(1) contrast(1.24) brightness(1.07)'
                    : 'contrast(1.24) brightness(1.18)',
                }}
                className={`absolute top-0 bottom-0 h-full object-contain pointer-events-none select-none transition-all duration-300 ${
                  isPaper ? 'mix-blend-multiply' : 'mix-blend-lighten'
                }`}
              />

              <svg
                viewBox="-56 0 412 400"
                tabIndex={-1}
                className="absolute inset-0 w-full h-full outline-none focus:outline-none select-none overflow-visible"
                role="img"
                aria-label={`${side} interactive muscle selector`}
              >
                <defs>
                  {ALL_PALETTE_ENTRIES.map(([mg, shade]) => (
                    <linearGradient
                      key={mg}
                      id={`muscle-grad-${mg}`}
                      x1="0%"
                      y1="0%"
                      x2="100%"
                      y2="100%"
                    >
                      <stop offset="0%" stopColor={shade.light} />
                      <stop offset="50%" stopColor={shade.primary} />
                      <stop offset="100%" stopColor={shade.dark} />
                    </linearGradient>
                  ))}
                  <filter id="muscle-active-glow" x="-15%" y="-15%" width="130%" height="130%">
                    <feDropShadow dx="0" dy="0" stdDeviation="2.5" floodOpacity="0.65" />
                  </filter>
                </defs>

                {regions.map((region) => {
                  const style = getRegionStyle(region.muscle);
                  const interactive = Boolean(onSelectMuscle);
                  const shade = MUSCLE_SHADE_PALETTE[region.muscle];
                  return (
                    <g
                      key={region.muscle}
                      onMouseEnter={() => setHoveredMuscle(region.muscle)}
                      onMouseLeave={() =>
                        setHoveredMuscle((prev) => (prev === region.muscle ? null : prev))
                      }
                      onClick={() => onSelectMuscle?.(region.muscle)}
                      filter={style.isHighlighted ? 'url(#muscle-active-glow)' : undefined}
                      className={`outline-none focus:outline-none ${
                        interactive ? 'cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      {region.paths.map((d, idx) => (
                        <path
                          key={idx}
                          d={d}
                          fill={style.fill}
                          fillOpacity={style.fillOpacity}
                          stroke={style.stroke}
                          strokeOpacity={style.strokeOpacity}
                          strokeWidth={style.strokeWidth}
                          strokeLinejoin="round"
                          className="transition-all duration-200 outline-none"
                        />
                      ))}

                      {region.fiberLines?.map((d, idx) => (
                        <path
                          key={`fiber-${idx}`}
                          d={d}
                          fill="none"
                          stroke={isPaper ? shade.dark : shade.light}
                          strokeOpacity={style.isHighlighted ? 0.55 : 0.3}
                          strokeWidth={0.75}
                          strokeLinecap="round"
                          className="pointer-events-none"
                        />
                      ))}
                    </g>
                  );
                })}

                {/* Particular Anatomical Callout Lines + Interactive Sub-Muscle Tags */}
                {!compact &&
                  mode === 'growth' &&
                  callouts.map((c) => {
                    const shade = MUSCLE_SHADE_PALETTE[c.muscle];
                    const readiness = readinessByMuscle[c.muscle] ?? 95;
                    const isReadinessView = atlasMode === 'readiness';
                    const activeColor = isReadinessView
                      ? getReadinessColor(readiness).fill
                      : shade.primary;
                    const isHovered =
                      hoveredCalloutId === c.id ||
                      (!hoveredCalloutId && hoveredMuscle === c.muscle);
                    const isSelected =
                      activeMuscle && activeMuscle !== 'All' && activeMuscle === c.muscle;
                    const isActive = isHovered || isSelected;
                    const dimmed = hasActiveFocus && !isActive;

                    const isLeft = c.side === 'left';
                    const badgeW = isReadinessView ? 92 : 89;
                    const badgeH = 19;
                    const badgeX = isLeft ? c.labelPos[0] - badgeW : c.labelPos[0];
                    const badgeY = c.labelPos[1] - badgeH / 2;

                    return (
                      <g
                        key={c.id}
                        onMouseEnter={() => {
                          setHoveredMuscle(c.muscle);
                          setHoveredCalloutId(c.id);
                        }}
                        onMouseLeave={() => {
                          setHoveredMuscle((prev) => (prev === c.muscle ? null : prev));
                          setHoveredCalloutId((prev) => (prev === c.id ? null : prev));
                        }}
                        onClick={() => onSelectMuscle?.(c.muscle)}
                        className="cursor-pointer outline-none"
                        style={{ opacity: dimmed ? 0.32 : 1, transition: 'opacity 180ms ease' }}
                      >
                        {/* Leader polyline */}
                        <polyline
                          points={`${c.anchor[0]},${c.anchor[1]} ${c.knee[0]},${c.knee[1]} ${c.labelPos[0]},${c.labelPos[1]}`}
                          fill="none"
                          stroke={activeColor}
                          strokeWidth={isActive ? 1.4 : 0.85}
                          strokeOpacity={isActive ? 0.96 : 0.65}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />

                        {/* Anchor node on muscle */}
                        <circle
                          cx={c.anchor[0]}
                          cy={c.anchor[1]}
                          r={isActive ? 3.2 : 2.2}
                          fill={isPaper ? '#FFFFFF' : '#05070B'}
                          stroke={activeColor}
                          strokeWidth={1.6}
                        />

                        {/* Crisp Particular Sub-Muscle Callout Tag */}
                        <rect
                          x={badgeX}
                          y={badgeY}
                          width={badgeW}
                          height={badgeH}
                          rx={5.5}
                          fill={
                            isActive
                              ? activeColor
                              : isPaper
                                ? 'rgba(255, 255, 255, 0.94)'
                                : 'rgba(12, 15, 22, 0.90)'
                          }
                          stroke={activeColor}
                          strokeWidth={isActive ? 1.2 : 0.7}
                          strokeOpacity={isActive ? 1 : 0.52}
                        />

                        {!isActive && (
                          <rect
                            x={isLeft ? badgeX + badgeW - 5 : badgeX + 3}
                            y={badgeY + 4}
                            width={2.2}
                            height={badgeH - 8}
                            rx={1.1}
                            fill={activeColor}
                          />
                        )}

                        <text
                          x={
                            isLeft
                              ? badgeX + badgeW - (isActive ? 5.5 : 8.5)
                              : badgeX + (isActive ? 5.5 : 8.5)
                          }
                          y={c.labelPos[1] + 2.9}
                          textAnchor={isLeft ? 'end' : 'start'}
                          fill={
                            isActive
                              ? '#FFFFFF'
                              : isPaper
                                ? '#0F172A'
                                : '#F1F5F9'
                          }
                          fontSize="7.9"
                          fontWeight={isActive ? '700' : '600'}
                          fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
                          letterSpacing="0.005em"
                        >
                          {isReadinessView
                            ? `${c.particularLabel} ${readiness}%`
                            : c.particularLabel}
                        </text>
                      </g>
                    );
                  })}
              </svg>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
