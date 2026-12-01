import { ArrowUpRight } from 'lucide-react';
import { HistoricalSession, UserSettings } from '../types/fitness';
import { formatWeight, toDisplayWeight } from '../utils/equipment';

interface WeeklySummaryPanelProps {
  history: HistoricalSession[];
  settings: UserSettings;
  todayCompletedSets: number;
  onOpenAnalytics?: () => void;
}

export function WeeklySummaryPanel({
  history,
  settings,
  todayCompletedSets,
  onOpenAnalytics,
}: WeeklySummaryPanelProps) {
  // Compute sessions within the last 7 days
  const now = new Date();
  const weekAgo = new Date();
  weekAgo.setDate(now.getDate() - 6);
  const weekAgoIso = weekAgo.toISOString().slice(0, 10);

  const weeklySessions = history.filter((s) => s.date >= weekAgoIso);
  const sessionsCount = weeklySessions.length + (todayCompletedSets > 0 && !weeklySessions.some((s) => s.date === now.toISOString().slice(0, 10)) ? 1 : 0);
  const weeklyGoal = settings.weeklySessionGoal;
  const weeklyPct = Math.min(100, Math.round((sessionsCount / Math.max(1, weeklyGoal)) * 100));

  const weeklyVolumeKg = weeklySessions.reduce((sum, s) => sum + s.totalVolumeKg, 0);

  // Peak e1RM across history
  let bestE1rmKg = 0;
  let bestLiftName = 'Barbell Back Squat';
  history.forEach((s) => {
    s.exercises.forEach((ex) => {
      if (ex.estimated1RMKg > bestE1rmKg) {
        bestE1rmKg = ex.estimated1RMKg;
        bestLiftName = ex.exerciseName;
      }
    });
  });

  // Build 7-day strip (Mon..Sun)
  const dayLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const activeDates = new Set(weeklySessions.map((s) => s.date));
  const todayIso = now.toISOString().slice(0, 10);
  if (todayCompletedSets > 0) activeDates.add(todayIso);

  const weekDays = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date();
    const currentDay = (d.getDay() + 6) % 7; // Mon = 0 .. Sun = 6
    d.setDate(d.getDate() - currentDay + i);
    const iso = d.toISOString().slice(0, 10);
    return {
      label: dayLabels[i],
      iso,
      isToday: iso === todayIso,
      completed: activeDates.has(iso),
    };
  });

  const recentFour = [...history]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 4);

  return (
    <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 flex flex-col justify-between gap-6">
      {/* Weekly Goal Summary */}
      <div>
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
            Weekly Goals
          </h2>
          <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
            {sessionsCount} / {weeklyGoal} sessions
          </span>
        </div>

        {/* 7-day monochrome consistency grid */}
        <div className="mt-4 grid grid-cols-7 gap-2">
          {weekDays.map((day) => (
            <div key={day.iso} className="flex flex-col items-center gap-1.5">
              <div
                className={`w-full aspect-square max-w-[36px] rounded-lg border flex items-center justify-center font-mono-tabular text-xs transition-colors ${
                  day.completed
                    ? 'bg-[var(--accent-bg)] border-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                    : day.isToday
                      ? 'border-[var(--border-strong)] text-[var(--text-primary)]'
                      : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
                }`}
              >
                {day.label}
              </div>
            </div>
          ))}
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 pt-4 border-t border-[var(--border-hairline)]">
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">7-Day Volume</div>
            <div className="mt-0.5 font-mono-tabular text-base font-semibold text-[var(--text-primary)]">
              {Math.round(toDisplayWeight(weeklyVolumeKg, settings.unit)).toLocaleString()}{' '}
              {settings.unit}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">Peak Est. 1RM</div>
            <div className="mt-0.5 font-mono-tabular text-base font-semibold text-[var(--text-primary)]">
              {formatWeight(bestE1rmKg, settings.unit)}
            </div>
            <div className="text-[10px] text-[var(--text-muted)] truncate">{bestLiftName}</div>
          </div>
        </div>

        {/* Weekly completion bar */}
        <div className="mt-4">
          <div className="h-1 w-full rounded-full bg-[var(--bg-surface-subtle)] overflow-hidden">
            <div
              className="h-full bg-[var(--text-primary)] transition-all duration-300"
              style={{ width: `${weeklyPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Recent Performance Metrics */}
      <div className="pt-4 border-t border-[var(--border-hairline)]">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-medium text-[var(--text-secondary)]">
            Recent Performance
          </h3>
          {onOpenAnalytics && (
            <button
              type="button"
              onClick={onOpenAnalytics}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-primary)] hover:opacity-75 transition-opacity cursor-pointer"
            >
              Full Trends
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="divide-y divide-[var(--border-hairline)]">
          {recentFour.map((session) => {
            const leadLift = session.exercises[0];
            return (
              <div
                key={session.id}
                className="w-full py-2.5 flex items-center justify-between gap-3 text-left"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                    {session.focusTitle}
                  </div>
                  <div className="mt-0.5 font-mono-tabular text-[11px] text-[var(--text-muted)] truncate">
                    {session.date} · {session.setsCompleted} sets
                    {leadLift
                      ? ` · ${leadLift.exerciseName} ${formatWeight(leadLift.topWeightKg, settings.unit)}×${leadLift.topReps}`
                      : ''}
                  </div>
                </div>
                <span className="font-mono-tabular text-xs font-medium text-[var(--text-primary)] shrink-0">
                  {Math.round(toDisplayWeight(session.totalVolumeKg, settings.unit)).toLocaleString()}{' '}
                  {settings.unit}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
