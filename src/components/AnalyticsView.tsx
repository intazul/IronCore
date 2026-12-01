import { useId, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Droplets,
  FileSpreadsheet,
  Flame,
  Layers,
  Moon,
  Search,
  Star,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  DailyNutritionLog,
  DailyWorkout,
  Exercise,
  HistoricalSession,
  MuscleGroup,
  UserSettings,
} from '../types/fitness';
import {
  ALL_MUSCLE_GROUPS,
  computeMuscleReadiness,
  formatWeight,
  getExerciseCategory,
  getGoldenExerciseForMuscle,
  getGoldenReason,
  getStrengthRank,
  toDisplayWeight,
} from '../utils/equipment';
import { getTodayIsoDate } from '../data/seedData';
import { WeeklySummaryPanel } from './WeeklySummaryPanel';
import { BodyAnatomy2D, MUSCLE_SHADE_PALETTE } from './BodyAnatomy2D';
import { EcgPulseLine } from './EcgPulseLine';

interface AnalyticsViewProps {
  history: HistoricalSession[];
  nutritionLog: DailyNutritionLog;
  settings: UserSettings;
  exercises: Exercise[];
  workout: DailyWorkout;
  todayCompletedSets: number;
  muscleGrowth: Record<MuscleGroup, number>;
}

type TimeframeFilter = '7d' | '30d' | 'all';
type AnalyticsTab = 'overview' | 'strength' | 'physique' | 'archive';

export function AnalyticsView({
  history,
  nutritionLog,
  settings,
  exercises,
  workout,
  todayCompletedSets,
  muscleGrowth,
}: AnalyticsViewProps) {
  const uid = useId().replace(/:/g, '');
  const [timeframe, setTimeframe] = useState<TimeframeFilter>('all');
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('overview');
  const [selectedPointIdx, setSelectedPointIdx] = useState<number | null>(null);
  const [selectedBarIdx, setSelectedBarIdx] = useState<number | null>(null);
  const [selectedHeatmapIso, setSelectedHeatmapIso] = useState<string | null>(null);
  const [selectedRadarAxis, setSelectedRadarAxis] = useState<string>('Push');
  const [mapFilter, setMapFilter] = useState<'All' | MuscleGroup>('All');
  const [mapMode, setMapMode] = useState<'growth' | 'readiness'>('growth');
  const [spotlightMuscle, setSpotlightMuscle] = useState<MuscleGroup>('Chest');
  const [prFilterMuscle, setPrFilterMuscle] = useState<'All' | MuscleGroup>('All');
  const [showAllPrs, setShowAllPrs] = useState(false);
  const [archiveQuery, setArchiveQuery] = useState('');
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);

  const isGoldDark = settings.theme === 'obsidian';
  const todayIso = getTodayIsoDate();

  const exerciseById = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);

  const filteredHistory = useMemo(() => {
    if (timeframe === 'all') return history;
    const days = timeframe === '7d' ? 7 : 30;
    const cutoff = Date.now() - days * 86400000;
    return history.filter((s) => {
      const ms = new Date(`${s.date}T00:00:00`).getTime();
      return !Number.isNaN(ms) && ms >= cutoff;
    });
  }, [history, timeframe]);

  // Executive KPIs across timeframe
  const kpiStats = useMemo(() => {
    const totalVolKg = filteredHistory.reduce((sum, s) => sum + s.totalVolumeKg, 0);
    const totalSets = filteredHistory.reduce((sum, s) => sum + s.setsCompleted, 0);
    const avgVolKg =
      filteredHistory.length > 0 ? Math.round(totalVolKg / filteredHistory.length) : 0;
    const avgDuration =
      filteredHistory.length > 0
        ? Math.round(
            filteredHistory.reduce((sum, s) => sum + s.durationMinutes, 0) / filteredHistory.length
          )
        : 0;

    // Peak e1RM across timeframe
    let peak1rmKg = 0;
    let peakLiftName = '—';
    filteredHistory.forEach((s) => {
      s.exercises.forEach((ex) => {
        if (ex.estimated1RMKg > peak1rmKg) {
          peak1rmKg = ex.estimated1RMKg;
          peakLiftName = ex.exerciseName;
        }
      });
    });

    // Active training streak (from full history + live sets today)
    const dates = new Set(history.map((s) => s.date));
    if (todayCompletedSets > 0) dates.add(todayIso);
    const cursor = new Date(`${todayIso}T00:00:00`);
    if (!dates.has(todayIso)) cursor.setDate(cursor.getDate() - 1);
    let streak = 0;
    for (let i = 0; i < 60; i++) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, '0');
      const d = String(cursor.getDate()).padStart(2, '0');
      const iso = `${y}-${m}-${d}`;
      if (dates.has(iso)) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }

    return {
      sessionsCount: filteredHistory.length,
      totalVolDisplay: Math.round(toDisplayWeight(totalVolKg, settings.unit)),
      avgVolDisplay: Math.round(toDisplayWeight(avgVolKg, settings.unit)),
      totalSets,
      avgDuration,
      peak1rmKg,
      peakLiftName,
      streak,
    };
  }, [filteredHistory, history, todayCompletedSets, todayIso, settings.unit]);

  // 28-day consistency heatmap (4 weeks × 7 columns)
  const heatmapDays = useMemo(() => {
    const map = new Map<string, HistoricalSession>();
    history.forEach((s) => map.set(s.date, s));
    const maxVol = Math.max(1, ...history.map((s) => s.totalVolumeKg));

    const days: {
      iso: string;
      label: string;
      session: HistoricalSession | undefined;
      intensity: number;
      isToday: boolean;
    }[] = [];

    for (let i = 27; i >= 0; i--) {
      const dt = new Date(`${todayIso}T00:00:00`);
      dt.setDate(dt.getDate() - i);
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const d = String(dt.getDate()).padStart(2, '0');
      const iso = `${y}-${m}-${d}`;
      const session = map.get(iso);
      const intensity = session ? Math.max(0.25, Math.min(1, session.totalVolumeKg / maxVol)) : 0;
      days.push({
        iso,
        label: dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        session,
        intensity,
        isToday: iso === todayIso,
      });
    }
    return days;
  }, [history, todayIso]);

  const activeHeatmapDay = useMemo(() => {
    if (selectedHeatmapIso) {
      return heatmapDays.find((d) => d.iso === selectedHeatmapIso) || null;
    }
    // Default to most recent logged day in the 28-day window
    for (let i = heatmapDays.length - 1; i >= 0; i--) {
      if (heatmapDays[i].session) return heatmapDays[i];
    }
    return heatmapDays[heatmapDays.length - 1];
  }, [heatmapDays, selectedHeatmapIso]);

  // Fuel & Recovery Integration Metrics
  const fuelMetrics = useMemo(() => {
    const kcal = nutritionLog.meals.reduce((s, m) => s + m.calories, 0);
    const protein = nutritionLog.meals.reduce((s, m) => s + m.protein, 0);
    const carbs = nutritionLog.meals.reduce((s, m) => s + m.carbs, 0);
    const bw = settings.bodyweightKg || 78;
    const proteinPerKg = Math.round((protein / bw) * 10) / 10;
    const kcalPct = Math.min(120, Math.round((kcal / Math.max(1, settings.nutritionTargets.calories)) * 100));
    const proteinPct = Math.min(120, Math.round((protein / Math.max(1, settings.nutritionTargets.protein)) * 100));
    const waterPct = Math.min(120, Math.round((nutritionLog.waterMl / Math.max(1, settings.nutritionTargets.waterMl)) * 100));
    const sleepHours = nutritionLog.sleepHours ?? 7.5;
    const readiness = nutritionLog.readinessScore ?? 4;

    let insight = 'Fuel & sleep are balanced for high-output hypertrophy sets.';
    if (proteinPct < 60) {
      insight = `Protein is at ${proteinPct}% of goal (${proteinPerKg}g/kg) — add a lean protein meal to maximize muscle protein synthesis.`;
    } else if (waterPct < 55) {
      insight = 'Hydration is below 55% — add 500ml water with electrolytes to prevent strength drop-offs.';
    } else if (sleepHours < 7) {
      insight = 'Sleep logged under 7h — prioritize controlled RPE and full rest timers today.';
    }

    return {
      kcal,
      protein,
      carbs,
      proteinPerKg,
      kcalPct,
      proteinPct,
      waterPct,
      sleepHours,
      readiness,
      insight,
    };
  }, [nutritionLog, settings.bodyweightKg, settings.nutritionTargets]);

  const todaySetsByMuscle = useMemo(() => {
    const map: Record<string, number> = {};
    workout.exercises.forEach((item) => {
      const ex = exerciseById.get(item.exerciseId);
      if (!ex) return;
      const done = item.sets.filter((s) => s.completed).length;
      if (done > 0) map[ex.muscleGroup] = (map[ex.muscleGroup] || 0) + done;
    });
    return map;
  }, [workout.exercises, exerciseById]);

  const hitMusclesTodayCount = useMemo(
    () => ALL_MUSCLE_GROUPS.filter((mg) => (todaySetsByMuscle[mg] || 0) > 0).length,
    [todaySetsByMuscle]
  );

  const trackedExercises = useMemo(() => {
    const map = new Map<string, { id: string; name: string; muscleGroup: MuscleGroup; count: number }>();
    filteredHistory.forEach((session) => {
      session.exercises.forEach((ex) => {
        const cur = map.get(ex.exerciseId);
        if (!cur) {
          map.set(ex.exerciseId, {
            id: ex.exerciseId,
            name: ex.exerciseName,
            muscleGroup: ex.muscleGroup,
            count: 1,
          });
        } else {
          cur.count += 1;
        }
      });
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [filteredHistory]);

  const [selectedLiftId, setSelectedLiftId] = useState<string>(
    trackedExercises[0]?.id || 'barbell-bench-press'
  );

  const activeLiftId = trackedExercises.some((e) => e.id === selectedLiftId)
    ? selectedLiftId
    : trackedExercises[0]?.id || 'barbell-bench-press';

  const activeLiftMeta = trackedExercises.find((e) => e.id === activeLiftId);

  const liftSeries = useMemo(() => {
    const pts: {
      date: string;
      e1rmKg: number;
      topWeightKg: number;
      topReps: number;
      volumeKg: number;
    }[] = [];
    const sorted = [...filteredHistory].sort((a, b) => a.date.localeCompare(b.date));
    for (const session of sorted) {
      const match = session.exercises.find((e) => e.exerciseId === activeLiftId);
      if (match) {
        pts.push({
          date: session.date,
          e1rmKg: match.estimated1RMKg,
          topWeightKg: match.topWeightKg,
          topReps: match.topReps,
          volumeKg: match.volumeKg,
        });
      }
    }
    return pts;
  }, [filteredHistory, activeLiftId]);

  const recentVolumeSeries = useMemo(() => {
    return [...filteredHistory].sort((a, b) => a.date.localeCompare(b.date)).slice(-8);
  }, [filteredHistory]);

  const muscleDistribution = useMemo(() => {
    const totals = new Map<MuscleGroup, number>();
    ALL_MUSCLE_GROUPS.forEach((m) => totals.set(m, 0));
    filteredHistory.forEach((session) => {
      session.exercises.forEach((ex) => {
        const normalized =
          (ex.muscleGroup as string) === 'Hamstrings & Glutes'
            ? ('Hamstrings' as MuscleGroup)
            : ex.muscleGroup;
        totals.set(normalized, (totals.get(normalized) || 0) + ex.volumeKg);
      });
    });
    const entries = Array.from(totals.entries())
      .map(([muscle, volumeKg]) => ({ muscle, volumeKg }))
      .sort((a, b) => b.volumeKg - a.volumeKg);
    const maxVol = Math.max(1, entries[0]?.volumeKg || 1);
    return entries.map((e) => ({ ...e, pct: Math.round((e.volumeKg / maxVol) * 100) }));
  }, [filteredHistory]);

  const readinessMap = useMemo(
    () => computeMuscleReadiness(history, todaySetsByMuscle),
    [history, todaySetsByMuscle]
  );

  const intensityByMuscle = useMemo(() => {
    const map: Partial<Record<MuscleGroup, number>> = {};
    if (mapMode === 'growth') {
      Object.entries(muscleGrowth).forEach(([muscle, val]) => {
        map[muscle as MuscleGroup] = val;
      });
    } else {
      Object.entries(readinessMap).forEach(([muscle, score]) => {
        map[muscle as MuscleGroup] = Math.round(score) / 100;
      });
    }
    return map;
  }, [muscleGrowth, readinessMap, mapMode]);

  const personalRecords = useMemo(() => {
    const bestByLift = new Map<
      string,
      {
        exerciseId: string;
        name: string;
        muscleGroup: MuscleGroup;
        bestE1rmKg: number;
        topWeightKg: number;
        topReps: number;
        date: string;
      }
    >();
    filteredHistory.forEach((s) => {
      s.exercises.forEach((ex) => {
        const cur = bestByLift.get(ex.exerciseId);
        if (!cur || ex.estimated1RMKg > cur.bestE1rmKg) {
          bestByLift.set(ex.exerciseId, {
            exerciseId: ex.exerciseId,
            name: ex.exerciseName,
            muscleGroup: ex.muscleGroup,
            bestE1rmKg: ex.estimated1RMKg,
            topWeightKg: ex.topWeightKg,
            topReps: ex.topReps,
            date: s.date,
          });
        }
      });
    });
    return Array.from(bestByLift.values()).sort((a, b) => b.bestE1rmKg - a.bestE1rmKg);
  }, [filteredHistory]);

  const displayedPrs = useMemo(() => {
    const filtered =
      prFilterMuscle === 'All'
        ? personalRecords
        : personalRecords.filter((p) => p.muscleGroup === prFilterMuscle);
    return showAllPrs ? filtered : filtered.slice(0, 6);
  }, [personalRecords, prFilterMuscle, showAllPrs]);

  const { radarAxes, pushPullRatio, upperLowerRatio, totalPatternVolKg } = useMemo(() => {
    const sums = { Push: 0, Pull: 0, Squat: 0, Hinge: 0, Core: 0 };
    filteredHistory.forEach((s) => {
      s.exercises.forEach((ex) => {
        const m = ex.muscleGroup as string;
        if (m === 'Chest' || m === 'Shoulders' || m === 'Triceps') {
          sums.Push += ex.volumeKg;
        } else if (m === 'Back' || m === 'Biceps' || m === 'Forearms') {
          sums.Pull += ex.volumeKg;
        } else if (m === 'Quads' || m === 'Calves') {
          sums.Squat += ex.volumeKg;
        } else if (m === 'Hamstrings' || m === 'Glutes' || m === 'Hamstrings & Glutes') {
          sums.Hinge += ex.volumeKg;
        } else {
          sums.Core += ex.volumeKg;
        }
      });
    });
    const maxAxis = Math.max(1, ...Object.values(sums));
    const totalPattern = Math.max(
      1,
      sums.Push + sums.Pull + sums.Squat + sums.Hinge + sums.Core
    );
    const axes = (['Push', 'Pull', 'Squat', 'Hinge', 'Core'] as const).map((label) => ({
      label,
      value: Math.max(0.2, sums[label] / maxAxis),
      rawKg: sums[label],
      sharePct: Math.round((sums[label] / totalPattern) * 100),
    }));

    const pp =
      sums.Pull > 0 ? (sums.Push / sums.Pull).toFixed(2) : sums.Push > 0 ? '1.00' : '—';
    const upper = sums.Push + sums.Pull;
    const lower = sums.Squat + sums.Hinge;
    const ul = lower > 0 ? (upper / lower).toFixed(2) : upper > 0 ? '1.00' : '—';

    return { radarAxes: axes, pushPullRatio: pp, upperLowerRatio: ul, totalPatternVolKg: totalPattern };
  }, [filteredHistory]);

  const goldenSpotlight = useMemo(
    () => getGoldenExerciseForMuscle(spotlightMuscle, settings.equipmentMode, exercises),
    [spotlightMuscle, settings.equipmentMode, exercises]
  );

  // SVG Line Chart coordinates
  const chartW = 560;
  const chartH = 200;
  const padX = 34;
  const padY = 24;

  const linePoints = useMemo(() => {
    if (liftSeries.length === 0) return [];
    const vals = liftSeries.map((p) => toDisplayWeight(p.e1rmKg, settings.unit));
    const minVal = Math.min(...vals) * 0.92;
    const maxVal = Math.max(...vals) * 1.05 || 100;
    const span = Math.max(1, maxVal - minVal);

    return liftSeries.map((pt, idx) => {
      const x =
        liftSeries.length === 1
          ? chartW / 2
          : padX + (idx / (liftSeries.length - 1)) * (chartW - padX * 2);
      const disp = toDisplayWeight(pt.e1rmKg, settings.unit);
      const y = chartH - padY - ((disp - minVal) / span) * (chartH - padY * 2);
      return { ...pt, x, y, display1RM: disp };
    });
  }, [liftSeries, settings.unit]);

  const activeLinePoint = useMemo(() => {
    if (linePoints.length === 0) return null;
    if (selectedPointIdx !== null && linePoints[selectedPointIdx]) {
      return { point: linePoints[selectedPointIdx], idx: selectedPointIdx };
    }
    const lastIdx = linePoints.length - 1;
    return { point: linePoints[lastIdx], idx: lastIdx };
  }, [linePoints, selectedPointIdx]);

  const polylineStr = linePoints.map((p) => `${p.x},${p.y}`).join(' ');
  const areaStr =
    linePoints.length > 0
      ? `${linePoints[0].x},${chartH - padY} ${polylineStr} ${
          linePoints[linePoints.length - 1].x
        },${chartH - padY}`
      : '';

  const delta1RM =
    linePoints.length >= 2
      ? Math.round((linePoints[linePoints.length - 1].display1RM - linePoints[0].display1RM) * 10) /
        10
      : 0;
  const deltaPct =
    linePoints.length >= 2 && linePoints[0].display1RM > 0
      ? Math.round(((delta1RM / linePoints[0].display1RM) * 100) * 10) / 10
      : 0;

  const activeLiftRank = useMemo(() => {
    if (linePoints.length === 0) return null;
    const bestKg = Math.max(...linePoints.map((p) => p.e1rmKg));
    return getStrengthRank(
      bestKg,
      settings.bodyweightKg || 78,
      activeLiftMeta?.name.toLowerCase().includes('dumbbell') ? 'dumbbell' : 'barbell'
    );
  }, [linePoints, settings.bodyweightKg, activeLiftMeta]);

  const handleExportJSON = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      unit: settings.unit,
      bodyweightKg: settings.bodyweightKg,
      equipmentProfile: settings.equipment,
      nutritionTargets: settings.nutritionTargets,
      todayNutrition: nutritionLog,
      workoutHistory: filteredHistory,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ironcore-health-record-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCSV = () => {
    const header = [
      'Date',
      'Session Focus',
      'Exercise',
      'Muscle Group',
      `Top Weight (${settings.unit})`,
      'Top Reps',
      `Estimated 1RM (${settings.unit})`,
      `Exercise Volume (${settings.unit})`,
    ].join(',');

    const rows: string[] = [];
    filteredHistory.forEach((s) => {
      s.exercises.forEach((ex) => {
        rows.push(
          [
            s.date,
            `"${s.focusTitle.replace(/"/g, '""')}"`,
            `"${ex.exerciseName.replace(/"/g, '""')}"`,
            `"${ex.muscleGroup}"`,
            toDisplayWeight(ex.topWeightKg, settings.unit),
            ex.topReps,
            toDisplayWeight(ex.estimated1RMKg, settings.unit),
            Math.round(toDisplayWeight(ex.volumeKg, settings.unit)),
          ].join(',')
        );
      });
    });

    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ironcore-strength-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const maxSessionVolume = Math.max(
    1,
    ...recentVolumeSeries.map((s) => toDisplayWeight(s.totalVolumeKg, settings.unit))
  );
  const avgRecentVolume =
    recentVolumeSeries.length > 0
      ? Math.round(
          recentVolumeSeries.reduce((s, x) => s + toDisplayWeight(x.totalVolumeKg, settings.unit), 0) /
            recentVolumeSeries.length
        )
      : 0;
  const activeVolumeBar =
    selectedBarIdx !== null && recentVolumeSeries[selectedBarIdx]
      ? recentVolumeSeries[selectedBarIdx]
      : recentVolumeSeries[recentVolumeSeries.length - 1] || null;

  // Symmetry Radar geometry
  const radarSize = 220;
  const rc = radarSize / 2;
  const rMax = 74;
  const radarPolygon = radarAxes
    .map((ax, i) => {
      const angle = ((i * 72 - 90) * Math.PI) / 180;
      const dist = ax.value * rMax;
      return `${rc + dist * Math.cos(angle)},${rc + dist * Math.sin(angle)}`;
    })
    .join(' ');

  const sortedSessions = useMemo(() => {
    const q = archiveQuery.trim().toLowerCase();
    return [...filteredHistory]
      .filter((s) => {
        if (!q) return true;
        return (
          s.focusTitle.toLowerCase().includes(q) ||
          s.date.includes(q) ||
          s.exercises.some(
            (ex) =>
              ex.exerciseName.toLowerCase().includes(q) ||
              ex.muscleGroup.toLowerCase().includes(q)
          )
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredHistory, archiveQuery]);

  const activeLiftShade =
    activeLiftMeta ? MUSCLE_SHADE_PALETTE[activeLiftMeta.muscleGroup]?.primary || '#10B981' : '#10B981';

  return (
    <div className="w-full mx-auto space-y-4 pb-10">
      {/* Page Title, Export & Timeframe Filter */}
      <div className="space-y-3 pb-3 border-b border-[var(--border-hairline)]">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-lg font-semibold text-[var(--text-primary)] truncate whitespace-nowrap">
              Performance Intelligence
            </h1>
            <p className="text-[11px] text-[var(--text-muted)] truncate whitespace-nowrap">
              Tonnage, strength curves, recovery & symmetry
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleExportCSV}
              className="h-9 px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportJSON}
              className="h-9 px-3 rounded-xl bg-[var(--accent-bg)] text-[var(--accent-fg)] text-xs font-semibold hover:opacity-90 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
          </div>
        </div>

        {/* Timeframe Filter */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          {(
            [
              { id: '7d', label: 'Last 7 Days' },
              { id: '30d', label: 'Last 30 Days' },
              { id: 'all', label: 'All Time' },
            ] as { id: TimeframeFilter; label: string }[]
          ).map((tf) => (
            <button
              key={tf.id}
              type="button"
              onClick={() => {
                setTimeframe(tf.id);
                setSelectedPointIdx(null);
                setSelectedBarIdx(null);
              }}
              className={`h-8 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                timeframe === tf.id
                  ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tf.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4-Card Executive Performance KPI Strip */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="p-3.5 rounded-2xl iron-card flex items-start gap-2.5">
          <TrendingUp className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="text-[10px] text-[var(--text-muted)]">Total Tonnage</div>
            <div className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)] truncate">
              {kpiStats.totalVolDisplay.toLocaleString()} {settings.unit}
            </div>
            <div className="text-[10px] font-mono-tabular text-[var(--text-muted)] truncate">
              Avg {kpiStats.avgVolDisplay.toLocaleString()}/session
            </div>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl iron-card flex items-start gap-2.5">
          <Flame className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="text-[10px] text-[var(--text-muted)]">Sessions & Streak</div>
            <div className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)] truncate">
              {kpiStats.sessionsCount} logged · {kpiStats.streak}d streak
            </div>
            <div className="text-[10px] font-mono-tabular text-[var(--text-muted)] truncate">
              Avg {kpiStats.avgDuration}m per workout
            </div>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl iron-card flex items-start gap-2.5">
          <Layers className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="text-[10px] text-[var(--text-muted)]">Working Sets</div>
            <div className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)] truncate">
              {kpiStats.totalSets} sets
            </div>
            <div className="text-[10px] font-mono-tabular text-[var(--text-muted)] truncate">
              Today: {todayCompletedSets} sets live
            </div>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl iron-card flex items-start gap-2.5">
          <Trophy className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="text-[10px] text-[var(--text-muted)]">Peak Est. 1RM</div>
            <div className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)] truncate">
              {kpiStats.peak1rmKg > 0 ? formatWeight(kpiStats.peak1rmKg, settings.unit) : '—'}
            </div>
            <div className="text-[10px] text-[var(--text-muted)] truncate">
              {kpiStats.peakLiftName}
            </div>
          </div>
        </div>
      </div>

      {/* 4-Tab Section Switcher */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'strength', label: 'Strength' },
            { id: 'physique', label: 'Body & Split' },
            { id: 'archive', label: 'Archive' },
          ] as { id: AnalyticsTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`h-8 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ==================== TAB 1: OVERVIEW ==================== */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          {/* 28-Day Training Consistency Heatmap */}
          <section className="rounded-2xl iron-card p-4 sm:p-5 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  28-Day Activity Heatmap
                </h2>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Tap any day block to inspect tonnage & focus
                </p>
              </div>
              <span className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                {heatmapDays.filter((d) => Boolean(d.session)).length}/28 active
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {heatmapDays.map((day) => {
                const isSelected = activeHeatmapDay?.iso === day.iso;
                return (
                  <button
                    key={day.iso}
                    type="button"
                    onClick={() => setSelectedHeatmapIso(day.iso)}
                    title={`${day.label}: ${day.session ? `${day.session.setsCompleted} sets` : 'Rest'}`}
                    className={`h-8 rounded-lg border transition-all cursor-pointer flex items-center justify-center font-mono-tabular text-[10px] ${
                      isSelected
                        ? 'ring-2 ring-[var(--text-primary)] border-[var(--text-primary)]'
                        : day.isToday
                          ? 'border-[var(--border-strong)]'
                          : 'border-[var(--border-hairline)]'
                    }`}
                    style={
                      day.session
                        ? {
                            backgroundColor: `rgba(16, 185, 129, ${0.22 + day.intensity * 0.65})`,
                            color: day.intensity > 0.55 ? '#04120C' : 'var(--text-primary)',
                            fontWeight: 600,
                          }
                        : { backgroundColor: 'var(--bg-canvas)', color: 'var(--text-muted)' }
                    }
                  >
                    {day.iso.slice(8)}
                  </button>
                );
              })}
            </div>

            {activeHeatmapDay && (
              <div className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2 text-xs font-mono-tabular">
                <div className="min-w-0">
                  <div className="text-[var(--text-primary)] font-semibold truncate">
                    {activeHeatmapDay.label}
                    {activeHeatmapDay.isToday ? ' · Today' : ''}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                    {activeHeatmapDay.session
                      ? activeHeatmapDay.session.focusTitle
                      : 'Recovery / Unlogged day'}
                  </div>
                </div>
                {activeHeatmapDay.session && (
                  <div className="text-right shrink-0">
                    <div className="text-[var(--text-primary)] font-semibold">
                      {Math.round(
                        toDisplayWeight(activeHeatmapDay.session.totalVolumeKg, settings.unit)
                      ).toLocaleString()}{' '}
                      {settings.unit}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      {activeHeatmapDay.session.setsCompleted} sets ·{' '}
                      {activeHeatmapDay.session.durationMinutes}m
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Fuel & Recovery Readiness Snapshot */}
          <section className="rounded-2xl iron-card p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Fuel & Recovery Readiness
                </h2>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Today’s nutrition, sleep & CNS capacity
                </p>
              </div>
              <EcgPulseLine
                strokeColor={fuelMetrics.readiness >= 4 ? '#10B981' : '#F59E0B'}
                height={22}
                speedSec={fuelMetrics.readiness >= 4 ? 2.1 : 2.8}
                label={`CNS ${fuelMetrics.readiness}/5`}
              />
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              <div className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                <div className="text-[9.5px] text-[var(--text-muted)] inline-flex items-center gap-0.5">
                  <Flame className="w-2.5 h-2.5 text-[#F59E0B]" /> Energy
                </div>
                <div className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)] mt-0.5">
                  {fuelMetrics.kcalPct}%
                </div>
                <div className="text-[9px] font-mono-tabular text-[var(--text-muted)] truncate">
                  {fuelMetrics.kcal} kcal
                </div>
              </div>

              <div className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                <div className="text-[9.5px] text-[var(--text-muted)] inline-flex items-center gap-0.5">
                  <Zap className="w-2.5 h-2.5 text-[#10B981]" /> Protein
                </div>
                <div className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)] mt-0.5">
                  {fuelMetrics.proteinPerKg}g/kg
                </div>
                <div className="text-[9px] font-mono-tabular text-[var(--text-muted)] truncate">
                  {fuelMetrics.protein}g ({fuelMetrics.proteinPct}%)
                </div>
              </div>

              <div className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                <div className="text-[9.5px] text-[var(--text-muted)] inline-flex items-center gap-0.5">
                  <Droplets className="w-2.5 h-2.5 text-[#06B6D4]" /> Water
                </div>
                <div className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)] mt-0.5">
                  {fuelMetrics.waterPct}%
                </div>
                <div className="text-[9px] font-mono-tabular text-[var(--text-muted)] truncate">
                  {(nutritionLog.waterMl / 1000).toFixed(1)}L
                </div>
              </div>

              <div className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                <div className="text-[9.5px] text-[var(--text-muted)] inline-flex items-center gap-0.5">
                  <Moon className="w-2.5 h-2.5 text-[#A78BFA]" /> Sleep
                </div>
                <div className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)] mt-0.5">
                  {fuelMetrics.sleepHours}h
                </div>
                <div className="text-[9px] font-mono-tabular text-[var(--text-muted)] truncate">
                  Readiness {fuelMetrics.readiness}/5
                </div>
              </div>
            </div>

            <div className="px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] text-[var(--text-secondary)]">
              {fuelMetrics.insight}
            </div>
          </section>

          {/* Session Volume Load Bar Chart (Tap-Friendly + Avg Line) */}
          <section className="rounded-2xl iron-card p-5 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-semibold text-[var(--text-primary)] whitespace-nowrap">
                  Session Volume Load
                </h3>
                <p className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                  Avg {avgRecentVolume.toLocaleString()} {settings.unit} · Tap a bar
                </p>
              </div>
              <span className="font-mono-tabular text-xs text-[var(--text-muted)] whitespace-nowrap">
                Last {recentVolumeSeries.length}
              </span>
            </div>

            {recentVolumeSeries.length === 0 ? (
              <div className="h-36 flex items-center justify-center text-xs text-[var(--text-muted)]">
                No sessions in this timeframe yet.
              </div>
            ) : (
              <>
                <div className="relative h-44 flex items-end justify-between gap-2 pt-6">
                  {/* Average Dashed Reference Line */}
                  {avgRecentVolume > 0 && (
                    <div
                      className="absolute left-0 right-0 border-t border-dashed border-[var(--border-strong)] pointer-events-none"
                      style={{
                        bottom: `${Math.max(18, Math.round((avgRecentVolume / maxSessionVolume) * 140) + 18)}px`,
                      }}
                    />
                  )}
                  {recentVolumeSeries.map((s, idx) => {
                    const volDisplay = Math.round(toDisplayWeight(s.totalVolumeKg, settings.unit));
                    const heightPct = Math.max(14, Math.round((volDisplay / maxSessionVolume) * 100));
                    const isActive = activeVolumeBar?.id === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedBarIdx(idx)}
                        className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 cursor-pointer group"
                      >
                        <span
                          className={`font-mono-tabular text-[9px] transition-opacity ${
                            isActive
                              ? 'text-[var(--text-primary)] opacity-100 font-semibold'
                              : 'text-[var(--text-muted)] opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          {Math.round(volDisplay / 100) / 10}k
                        </span>
                        <div
                          style={{ height: `${heightPct}%` }}
                          className={`w-full max-w-[30px] rounded-t-lg transition-all duration-200 ${
                            isActive
                              ? 'bg-[#10B981] shadow-sm'
                              : 'bg-[var(--text-primary)]/45 hover:bg-[var(--text-primary)]/80'
                          }`}
                        />
                        <span className="font-mono-tabular text-[9px] text-[var(--text-muted)]">
                          {s.date.slice(5)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {activeVolumeBar && (
                  <div className="px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2 text-xs font-mono-tabular">
                    <div className="min-w-0">
                      <div className="text-[var(--text-primary)] font-semibold truncate">
                        {activeVolumeBar.focusTitle}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {activeVolumeBar.date} · {activeVolumeBar.setsCompleted} sets ·{' '}
                        {activeVolumeBar.durationMinutes}m
                      </div>
                    </div>
                    <span className="text-[var(--text-primary)] font-semibold shrink-0">
                      {Math.round(
                        toDisplayWeight(activeVolumeBar.totalVolumeKg, settings.unit)
                      ).toLocaleString()}{' '}
                      {settings.unit}
                    </span>
                  </div>
                )}
              </>
            )}
          </section>

          <WeeklySummaryPanel
            history={filteredHistory}
            settings={settings}
            todayCompletedSets={todayCompletedSets}
          />
        </div>
      )}

      {/* ==================== TAB 2: STRENGTH & PRs ==================== */}
      {activeTab === 'strength' && (
        <div className="space-y-4">
          {/* Interactive Strength Progression Chart */}
          <section className="rounded-2xl iron-card p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                  Estimated 1RM Trajectory ({settings.unit})
                </div>
                <div className="mt-0.5 flex items-baseline gap-2.5 flex-wrap">
                  <span className="font-display text-2xl font-semibold tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                    {linePoints.length > 0
                      ? `${linePoints[linePoints.length - 1].display1RM} ${settings.unit}`
                      : '—'}
                  </span>
                  {delta1RM !== 0 && (
                    <span
                      className={`font-mono-tabular text-xs font-semibold whitespace-nowrap ${
                        delta1RM > 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                      }`}
                    >
                      {delta1RM > 0 ? `+${delta1RM}` : delta1RM} {settings.unit} (
                      {deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`})
                    </span>
                  )}
                </div>
              </div>

              {activeLiftRank && (
                <div className="text-right shrink-0">
                  <div className="inline-flex items-center gap-1 text-[11px] font-mono-tabular font-semibold text-[#D4AF37]">
                    <Award className="w-3.5 h-3.5" />
                    {activeLiftRank.tier}
                  </div>
                  <div className="text-[10px] font-mono-tabular text-[var(--text-muted)]">
                    {activeLiftRank.ratio}× BW
                  </div>
                </div>
              )}
            </div>

            {/* Lift Selector */}
            <div className="grid grid-cols-2 gap-1.5 w-full">
              {trackedExercises.map((ex) => {
                const shade = MUSCLE_SHADE_PALETTE[ex.muscleGroup]?.primary || '#10B981';
                return (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => {
                      setSelectedLiftId(ex.id);
                      setSelectedPointIdx(null);
                    }}
                    className={`h-8 px-2.5 rounded-lg text-[11px] font-medium flex items-center gap-1.5 min-w-0 transition-colors cursor-pointer ${
                      activeLiftId === ex.id
                        ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                        : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: shade }}
                    />
                    <span className="truncate whitespace-nowrap flex-1 text-left">{ex.name}</span>
                    <span className="font-mono-tabular text-[9px] opacity-70 shrink-0">
                      {ex.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {linePoints.length === 0 ? (
              <div className="h-44 flex items-center justify-center text-xs text-[var(--text-muted)]">
                Log completed sets for this exercise to chart progression.
              </div>
            ) : (
              <div className="space-y-2.5">
                <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-48 overflow-visible">
                  <defs>
                    <linearGradient id={`1rm-grad-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor={activeLiftShade} stopOpacity="0.28" />
                      <stop offset="100%" stopColor={activeLiftShade} stopOpacity="0.01" />
                    </linearGradient>
                  </defs>

                  {[0.2, 0.5, 0.8].map((frac) => (
                    <line
                      key={frac}
                      x1={padX}
                      y1={padY + frac * (chartH - padY * 2)}
                      x2={chartW - padX}
                      y2={padY + frac * (chartH - padY * 2)}
                      stroke="var(--border-hairline)"
                      strokeDasharray="3 3"
                    />
                  ))}
                  <polygon points={areaStr} fill={`url(#1rm-grad-${uid})`} />
                  <polyline
                    fill="none"
                    stroke={activeLiftShade}
                    strokeWidth="2.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={polylineStr}
                  />
                  {linePoints.map((pt, idx) => {
                    const isSelected = activeLinePoint?.idx === idx;
                    return (
                      <g
                        key={pt.date + idx}
                        onClick={() => setSelectedPointIdx(idx)}
                        onMouseEnter={() => setSelectedPointIdx(idx)}
                        className="cursor-pointer"
                      >
                        <circle cx={pt.x} cy={pt.y} r="16" fill="transparent" />
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isSelected ? 6.5 : 4}
                          fill={isSelected ? activeLiftShade : 'var(--bg-canvas)'}
                          stroke={activeLiftShade}
                          strokeWidth="2.5"
                        />
                        <text
                          x={pt.x}
                          y={chartH - 4}
                          textAnchor="middle"
                          fill={isSelected ? 'var(--text-primary)' : 'var(--text-muted)'}
                          className="font-mono text-[9px]"
                        >
                          {pt.date.slice(5)}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {activeLinePoint && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono-tabular">
                    <div>
                      <div className="text-[var(--text-primary)] font-semibold">
                        {activeLinePoint.point.date}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        Vol {Math.round(toDisplayWeight(activeLinePoint.point.volumeKg, settings.unit)).toLocaleString()}{' '}
                        {settings.unit}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[var(--text-primary)] font-semibold">
                        1RM {activeLinePoint.point.display1RM} {settings.unit}
                      </div>
                      <div className="text-[10px] text-[var(--text-secondary)]">
                        Top Set: {formatWeight(activeLinePoint.point.topWeightKg, settings.unit)} ×{' '}
                        {activeLinePoint.point.topReps}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Personal Records Vault & Strength Tiers */}
          <section className="rounded-2xl iron-card p-4 sm:p-5 space-y-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)] whitespace-nowrap">
                  Personal Records Vault
                </h2>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {personalRecords.length} tracked lifts · BW {formatWeight(settings.bodyweightKg || 78, settings.unit)}
                </p>
              </div>
              {personalRecords.length > 6 && (
                <button
                  type="button"
                  onClick={() => setShowAllPrs((v) => !v)}
                  className="text-xs font-medium text-[var(--text-primary)] hover:opacity-75 cursor-pointer"
                >
                  {showAllPrs ? 'Top 6' : `All (${personalRecords.length})`}
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              {(['All', ...ALL_MUSCLE_GROUPS] as const).map((mg) => (
                <button
                  key={mg}
                  type="button"
                  onClick={() => setPrFilterMuscle(mg)}
                  className={`h-7 px-2.5 rounded-lg text-[10px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    prFilterMuscle === mg
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                  }`}
                >
                  {mg}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2">
              {displayedPrs.length === 0 ? (
                <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                  No personal records logged for {prFilterMuscle} in this timeframe.
                </div>
              ) : (
                displayedPrs.map((pr) => {
                  const rank = getStrengthRank(
                    pr.bestE1rmKg,
                    settings.bodyweightKg || 78,
                    pr.name.toLowerCase().includes('dumbbell') ? 'dumbbell' : 'barbell'
                  );
                  const shade = MUSCLE_SHADE_PALETTE[pr.muscleGroup]?.primary || '#10B981';
                  const ratioPct = Math.min(100, Math.round((rank.ratio / 2.0) * 100));
                  return (
                    <div
                      key={pr.exerciseId}
                      className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] truncate">
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: shade }}
                          />
                          {pr.muscleGroup} · {pr.date}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono-tabular text-[10px] font-semibold text-[#D4AF37] whitespace-nowrap">
                          <Award className="w-3 h-3" />
                          {rank.tier} · {rank.ratio}× BW
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-display text-sm font-semibold text-[var(--text-primary)] truncate">
                          {pr.name}
                        </span>
                        <span className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)] shrink-0">
                          1RM {formatWeight(pr.bestE1rmKg, settings.unit)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${ratioPct}%`, backgroundColor: shade }}
                          />
                        </div>
                        <span className="font-mono-tabular text-[10px] text-[var(--text-muted)] shrink-0">
                          {formatWeight(pr.topWeightKg, settings.unit)}×{pr.topReps}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Golden Best Lift Spotlight by Muscle */}
          <section
            className={`rounded-2xl border p-4 space-y-3 ${
              isGoldDark ? 'border-[#D4AF37] bg-[#151104]' : 'border-[#B8860B] bg-[#FFFDF2]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div
                className={`inline-flex items-center gap-1.5 text-xs font-mono-tabular font-semibold uppercase ${
                  isGoldDark ? 'text-[#F5C542]' : 'text-[#9A7209]'
                }`}
              >
                <Star className="w-3.5 h-3.5 fill-current" />
                <span>Golden Best Spotlight</span>
              </div>
              <span className="text-[10px] font-mono-tabular text-[var(--text-muted)] whitespace-nowrap">
                {settings.equipmentMode === 'plate' ? 'Plates Mode' : 'DB + Barbell'}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1">
              {ALL_MUSCLE_GROUPS.map((mg) => (
                <button
                  key={mg}
                  type="button"
                  onClick={() => setSpotlightMuscle(mg)}
                  className={`h-7 px-1.5 rounded-lg text-[10px] font-medium truncate whitespace-nowrap transition-colors cursor-pointer ${
                    spotlightMuscle === mg
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                  }`}
                >
                  {mg}
                </button>
              ))}
            </div>

            {goldenSpotlight && (
              <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1">
                <div className="font-display text-base font-semibold text-[var(--text-primary)]">
                  {goldenSpotlight.name}
                </div>
                <div className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                  {goldenSpotlight.muscleGroup} · {getExerciseCategory(goldenSpotlight)} ·{' '}
                  {goldenSpotlight.equipmentType}
                </div>
                <div className={`text-xs ${isGoldDark ? 'text-[#EBD698]' : 'text-[#6B4F05]'}`}>
                  {getGoldenReason(goldenSpotlight)}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== TAB 3: BODY & SPLIT ==================== */}
      {activeTab === 'physique' && (
        <div className="space-y-4">
          {/* Daily 11-Muscle Coverage & Readiness Matrix */}
          <section className="rounded-2xl iron-card p-4 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)] whitespace-nowrap">
                11-Muscle Daily Matrix
              </h2>
              <span className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap">
                {hitMusclesTodayCount}/11 Hit Today
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {ALL_MUSCLE_GROUPS.map((mg) => {
                const doneToday = todaySetsByMuscle[mg] || 0;
                const readyPct = readinessMap[mg] ?? 95;
                const shade = MUSCLE_SHADE_PALETTE[mg];
                return (
                  <div
                    key={mg}
                    className={`p-2 rounded-xl border min-w-0 transition-colors ${
                      doneToday > 0
                        ? 'bg-[var(--bg-surface-elevated)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                    }`}
                    style={doneToday > 0 ? { borderColor: shade.primary } : undefined}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-1 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: shade.primary }}
                        />
                        <span className="text-[11px] font-medium text-[var(--text-primary)] truncate whitespace-nowrap">
                          {mg}
                        </span>
                      </span>
                      {doneToday > 0 && (
                        <Check
                          className="w-3 h-3 shrink-0 stroke-[2.5]"
                          style={{ color: shade.primary }}
                        />
                      )}
                    </div>
                    <div className="mt-0.5 text-[10px] font-mono-tabular text-[var(--text-muted)] truncate whitespace-nowrap">
                      {doneToday > 0 ? `${doneToday} sets today` : `${readyPct}% ready`}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Balance Ratios */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border-hairline)]">
              <div className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                <div className="text-[10px] text-[var(--text-muted)] whitespace-nowrap">
                  Push : Pull Balance
                </div>
                <div className="mt-0.5 font-mono-tabular text-sm font-semibold text-[var(--text-primary)]">
                  {pushPullRatio}×
                </div>
              </div>
              <div className="p-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                <div className="text-[10px] text-[var(--text-muted)] whitespace-nowrap">
                  Upper : Lower Balance
                </div>
                <div className="mt-0.5 font-mono-tabular text-sm font-semibold text-[var(--text-primary)]">
                  {upperLowerRatio}×
                </div>
              </div>
            </div>
          </section>

          {/* Body-Map (Growth Shading vs Muscle Readiness) */}
          <section className="rounded-2xl iron-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)] truncate whitespace-nowrap">
                {mapMode === 'growth' ? 'Muscle Growth Shading' : 'Muscle Readiness'}
              </h2>
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] shrink-0">
                <button
                  type="button"
                  onClick={() => setMapMode('growth')}
                  className={`px-2 py-1 rounded-md text-[10px] font-medium whitespace-nowrap cursor-pointer ${
                    mapMode === 'growth'
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  Growth
                </button>
                <button
                  type="button"
                  onClick={() => setMapMode('readiness')}
                  className={`px-2 py-1 rounded-md text-[10px] font-medium whitespace-nowrap cursor-pointer ${
                    mapMode === 'readiness'
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  Readiness
                </button>
              </div>
            </div>

            <div className="-mx-5">
              <BodyAnatomy2D
                mode="growth"
                theme={settings.theme}
                muscleGrowth={intensityByMuscle}
                activeMuscle={mapFilter}
                onSelectMuscle={(m) => setMapFilter((prev) => (prev === m ? 'All' : m))}
                compact
                frameless
              />
            </div>

            {mapFilter !== 'All' && (
              <div className="flex items-center justify-between text-xs font-mono-tabular px-1 text-[var(--text-secondary)]">
                <span className="flex items-center gap-1.5">
                  <span
                    className="w-1 h-3.5 rounded-full shrink-0"
                    style={{ backgroundColor: MUSCLE_SHADE_PALETTE[mapFilter].primary }}
                  />
                  <span>{mapFilter}</span>
                </span>
                <span>
                  {mapMode === 'readiness'
                    ? `${readinessMap[mapFilter] ?? 95}% Recovered`
                    : `${Math.round((muscleGrowth[mapFilter] ?? 0.14) * 100)}% Training Growth`}
                </span>
              </div>
            )}
          </section>

          {/* Interactive 5-Axis Symmetry Radar */}
          <section className="rounded-2xl iron-card p-5 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)] truncate whitespace-nowrap">
                Movement Symmetry
              </h2>
              <span className="font-mono-tabular text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                {Math.round(toDisplayWeight(totalPatternVolKg, settings.unit)).toLocaleString()}{' '}
                {settings.unit} total
              </span>
            </div>

            <div className="flex items-center justify-center py-1">
              <svg viewBox={`0 0 ${radarSize} ${radarSize}`} className="w-52 h-52 select-none">
                {[0.33, 0.66, 1].map((scale) => {
                  const pts = radarAxes
                    .map((_, i) => {
                      const angle = ((i * 72 - 90) * Math.PI) / 180;
                      const dist = scale * rMax;
                      return `${rc + dist * Math.cos(angle)},${rc + dist * Math.sin(angle)}`;
                    })
                    .join(' ');
                  return (
                    <polygon
                      key={scale}
                      points={pts}
                      fill="none"
                      stroke="var(--border-hairline)"
                      strokeWidth="1"
                    />
                  );
                })}

                {radarAxes.map((ax, i) => {
                  const angle = ((i * 72 - 90) * Math.PI) / 180;
                  const x2 = rc + rMax * Math.cos(angle);
                  const y2 = rc + rMax * Math.sin(angle);
                  const lx = rc + (rMax + 20) * Math.cos(angle);
                  const ly = rc + (rMax + 18) * Math.sin(angle);
                  return (
                    <g key={ax.label}>
                      <line
                        x1={rc}
                        y1={rc}
                        x2={x2}
                        y2={y2}
                        stroke="var(--border-hairline)"
                        strokeWidth="1"
                      />
                      <text
                        x={lx}
                        y={ly + 3}
                        textAnchor="middle"
                        fill={
                          selectedRadarAxis === ax.label
                            ? 'var(--text-primary)'
                            : 'var(--text-secondary)'
                        }
                        className="font-mono text-[10px]"
                      >
                        {ax.label}
                      </text>
                    </g>
                  );
                })}

                <polygon
                  points={radarPolygon}
                  fill="#10B981"
                  fillOpacity="0.18"
                  stroke="#10B981"
                  strokeWidth="2"
                />
              </svg>
            </div>

            <div className="grid grid-cols-5 gap-1">
              {radarAxes.map((ax) => (
                <button
                  key={ax.label}
                  type="button"
                  onClick={() => setSelectedRadarAxis(ax.label)}
                  className={`p-1.5 rounded-lg border text-center cursor-pointer transition-colors ${
                    selectedRadarAxis === ax.label
                      ? 'border-[var(--border-strong)] bg-[var(--bg-surface-elevated)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                  }`}
                >
                  <div className="text-[10px] font-medium text-[var(--text-primary)]">{ax.label}</div>
                  <div className="font-mono-tabular text-[9.5px] text-[var(--text-muted)]">
                    {ax.sharePct}%
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Muscle Volume Split */}
          <section className="rounded-2xl iron-card p-5">
            <div className="flex items-baseline justify-between mb-4">
              <h3 className="font-display text-base font-semibold text-[var(--text-primary)] whitespace-nowrap">
                Muscle Volume Split
              </h3>
              <span className="font-mono-tabular text-xs text-[var(--text-muted)] whitespace-nowrap">
                {settings.unit}
              </span>
            </div>

            <div className="space-y-3">
              {muscleDistribution.map((item) => {
                const shade = MUSCLE_SHADE_PALETTE[item.muscle];
                return (
                  <div key={item.muscle}>
                    <div className="flex items-center justify-between text-xs mb-1 gap-2">
                      <span className="flex items-center gap-1.5 text-[var(--text-secondary)] truncate whitespace-nowrap">
                        <span
                          className="w-1 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: shade.primary }}
                        />
                        <span className="truncate">{item.muscle}</span>
                      </span>
                      <span className="font-mono-tabular text-[var(--text-primary)] whitespace-nowrap shrink-0">
                        {Math.round(toDisplayWeight(item.volumeKg, settings.unit)).toLocaleString()}{' '}
                        {settings.unit}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[var(--bg-surface-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${item.pct}%`,
                          backgroundColor: shade.primary,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 4: WORKOUT ARCHIVE ==================== */}
      {activeTab === 'archive' && (
        <section className="rounded-2xl iron-card p-4 sm:p-5 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Workout Log Archive
            </h3>
            <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
              {sortedSessions.length} sessions
            </span>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={archiveQuery}
              onChange={(e) => setArchiveQuery(e.target.value)}
              placeholder="Search exercise, muscle, focus or date..."
              className="w-full h-9 pl-8 pr-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div className="divide-y divide-[var(--border-hairline)]">
            {sortedSessions.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                No matching workout sessions found.
              </div>
            ) : (
              sortedSessions.map((session) => {
                const expanded = expandedSessionId === session.id;
                return (
                  <div key={session.id} className="py-2.5">
                    <button
                      type="button"
                      onClick={() => setExpandedSessionId(expanded ? null : session.id)}
                      className="w-full flex items-center justify-between gap-3 text-left cursor-pointer py-1"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-medium text-[var(--text-primary)] truncate whitespace-nowrap">
                          {session.focusTitle}
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[var(--text-muted)] truncate whitespace-nowrap">
                          {session.date} · {session.durationMinutes} min · {session.setsCompleted}{' '}
                          sets · {session.exercises.length} lifts
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap">
                          {Math.round(
                            toDisplayWeight(session.totalVolumeKg, settings.unit)
                          ).toLocaleString()}{' '}
                          {settings.unit}
                        </span>
                        {expanded ? (
                          <ChevronUp className="w-4 h-4 text-[var(--text-muted)]" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
                        )}
                      </div>
                    </button>

                    {expanded && (
                      <div className="mt-2 pl-3 border-l border-[var(--border-strong)] space-y-1.5">
                        {session.notes && (
                          <div className="text-[11px] italic text-[var(--text-secondary)]">
                            “{session.notes}”
                          </div>
                        )}
                        {session.exercises.map((ex) => (
                          <div
                            key={ex.exerciseId}
                            className="flex items-center justify-between gap-2 text-xs font-mono-tabular"
                          >
                            <span className="text-[var(--text-secondary)] truncate whitespace-nowrap">
                              {ex.exerciseName}
                              {ex.setsCompleted ? ` (${ex.setsCompleted}s)` : ''}
                            </span>
                            <span className="text-[var(--text-primary)] whitespace-nowrap shrink-0">
                              {formatWeight(ex.topWeightKg, settings.unit)} × {ex.topReps} (1RM{' '}
                              {formatWeight(ex.estimated1RMKg, settings.unit)})
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}
    </div>
  );
}
