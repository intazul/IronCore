import { useMemo } from 'react';
import { CalendarCheck, Flame, Layers, TrendingUp } from 'lucide-react';
import {
  DailyNutritionLog,
  DailyWorkout,
  EquipmentMode,
  Exercise,
  HistoricalSession,
  MuscleGroup,
  NutritionTargets,
  WeightUnit,
} from '../types/fitness';
import { ScheduledDayPlan, toDisplayWeight } from '../utils/equipment';
import { getTodayIsoDate } from '../data/seedData';
import { CalendarQuickLogPayload, WorkoutCalendarPanel } from './WorkoutCalendarPanel';

interface CalendarViewProps {
  history: HistoricalSession[];
  exercises: Exercise[];
  equipmentMode: EquipmentMode;
  weeklyGoal: number;
  unit: WeightUnit;
  workout: DailyWorkout;
  nutritionLog: DailyNutritionLog;
  nutritionTargets: NutritionTargets;
  onStartDayPlan: (plan: ScheduledDayPlan, isoDate: string) => void;
  onInspectMuscle: (muscle: MuscleGroup) => void;
  onLogExercise: (isoDate: string, payload: CalendarQuickLogPayload) => void;
  onDeleteLoggedExercise: (isoDate: string, exerciseId: string) => void;
  onSaveDayNote: (isoDate: string, note: string) => void;
  onCommitTodaySession: () => void;
}

export function CalendarView({
  history,
  exercises,
  equipmentMode,
  weeklyGoal,
  unit,
  workout,
  nutritionLog,
  nutritionTargets,
  onStartDayPlan,
  onInspectMuscle,
  onLogExercise,
  onDeleteLoggedExercise,
  onSaveDayNote,
  onCommitTodaySession,
}: CalendarViewProps) {
  const todayIso = getTodayIsoDate();
  const thisMonthPrefix = useMemo(() => todayIso.slice(0, 7), [todayIso]);

  const monthStats = useMemo(() => {
    const inMonth = history.filter((s) => s.date.startsWith(thisMonthPrefix));
    const totalVolKg = inMonth.reduce((sum, s) => sum + s.totalVolumeKg, 0);
    const totalSets = inMonth.reduce((sum, s) => sum + s.setsCompleted, 0);
    const avgMin =
      inMonth.length > 0
        ? Math.round(inMonth.reduce((sum, s) => sum + s.durationMinutes, 0) / inMonth.length)
        : 0;
    return {
      count: inMonth.length,
      totalVolDisplay: Math.round(toDisplayWeight(totalVolKg, unit)),
      totalSets,
      avgMin,
    };
  }, [history, thisMonthPrefix, unit]);

  const streakDays = useMemo(() => {
    const loggedDates = new Set(history.map((s) => s.date));
    const hasLiveToday =
      workout.date === todayIso && workout.exercises.some((e) => e.sets.some((s) => s.completed));
    if (hasLiveToday) loggedDates.add(todayIso);

    if (loggedDates.size === 0) return 0;

    // Count consecutive days ending at today (or yesterday if today isn't logged yet)
    const cursor = new Date(`${todayIso}T00:00:00`);
    const curIso = cursor.toISOString().slice(0, 10);
    if (!loggedDates.has(curIso)) {
      cursor.setDate(cursor.getDate() - 1);
    }

    let streak = 0;
    for (let i = 0; i < 60; i++) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, '0');
      const d = String(cursor.getDate()).padStart(2, '0');
      const iso = `${y}-${m}-${d}`;
      if (loggedDates.has(iso)) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  }, [history, workout, todayIso]);

  return (
    <div className="w-full space-y-4 pb-8">
      <div className="grid grid-cols-2 gap-2.5">
        <div className="p-3.5 rounded-2xl iron-card flex items-center gap-2.5">
          <CalendarCheck className="w-4 h-4 text-[#10B981] shrink-0" />
          <div className="min-w-0">
            <div className="text-[10px] text-[var(--text-muted)] truncate">This Month</div>
            <div className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)] truncate">
              {monthStats.count} days · {weeklyGoal}/wk
            </div>
          </div>
        </div>
        <div className="p-3.5 rounded-2xl iron-card flex items-center gap-2.5">
          <TrendingUp className="w-4 h-4 text-[#38BDF8] shrink-0" />
          <div className="min-w-0">
            <div className="text-[10px] text-[var(--text-muted)] truncate">Month Tonnage</div>
            <div className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)] truncate">
              {monthStats.totalVolDisplay.toLocaleString()} {unit}
            </div>
          </div>
        </div>
        <div className="p-3.5 rounded-2xl iron-card flex items-center gap-2.5">
          <Flame className="w-4 h-4 text-[#F59E0B] shrink-0" />
          <div className="min-w-0">
            <div className="text-[10px] text-[var(--text-muted)] truncate">Active Streak</div>
            <div className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)] truncate">
              {streakDays} {streakDays === 1 ? 'day' : 'days'} · {history.length} total
            </div>
          </div>
        </div>
        <div className="p-3.5 rounded-2xl iron-card flex items-center gap-2.5">
          <Layers className="w-4 h-4 text-[#A78BFA] shrink-0" />
          <div className="min-w-0">
            <div className="text-[10px] text-[var(--text-muted)] truncate">Logged Sets (Mo)</div>
            <div className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)] truncate">
              {monthStats.totalSets} sets{monthStats.avgMin > 0 ? ` · ${monthStats.avgMin}m` : ''}
            </div>
          </div>
        </div>
      </div>

      <WorkoutCalendarPanel
        history={history}
        exercises={exercises}
        equipmentMode={equipmentMode}
        unit={unit}
        workout={workout}
        nutritionLog={nutritionLog}
        nutritionTargets={nutritionTargets}
        onStartDayPlan={onStartDayPlan}
        onInspectMuscle={onInspectMuscle}
        onLogExercise={onLogExercise}
        onDeleteLoggedExercise={onDeleteLoggedExercise}
        onSaveDayNote={onSaveDayNote}
        onCommitTodaySession={onCommitTodaySession}
      />
    </div>
  );
}
