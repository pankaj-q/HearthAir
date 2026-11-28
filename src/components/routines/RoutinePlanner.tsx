import { useMemo, useState } from "react";
import { Check, Circle, Sparkles } from "lucide-react";
import type { RoutineTimeOfDay, TailoredRoutine } from "@shared/types";
import { TagPill } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

interface RoutinePlannerProps {
  routines: TailoredRoutine[];
  busy: boolean;
  onToggleRoutine: (routineId: string) => void;
}

const TIME_FILTERS: Array<{ id: "all" | RoutineTimeOfDay; label: string }> = [
  { id: "all", label: "All Day" },
  { id: "morning", label: "Morning" },
  { id: "midday", label: "Midday" },
  { id: "evening", label: "Evening" },
];

export function RoutinePlanner({ routines, busy, onToggleRoutine }: RoutinePlannerProps) {
  const [timeFilter, setTimeFilter] = useState<"all" | RoutineTimeOfDay>("all");

  const visible = useMemo(
    () =>
      timeFilter === "all"
        ? routines
        : routines.filter((item) => item.timeOfDay === timeFilter),
    [routines, timeFilter]
  );

  const completedCount = useMemo(
    () => routines.filter((r) => r.completed).length,
    [routines]
  );
  const pct = routines.length > 0 ? Math.round((completedCount / routines.length) * 100) : 0;

  return (
    <section aria-labelledby="routines-heading" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <h2 id="routines-heading" className="text-lg font-semibold text-[var(--ink-primary)]">
            Low-Emission Daily Routines
          </h2>
          <div className="flex items-center gap-3 text-xs text-[var(--ink-secondary)]">
            <span className="tabular-nums font-semibold text-[var(--ink-figure-blue)]">
              {completedCount}/{routines.length} completed ({pct}%)
            </span>
            <progress
              aria-label="Daily routine completion progress"
              aria-valuemin={0}
              aria-valuemax={Math.max(1, routines.length)}
              aria-valuenow={completedCount}
              aria-valuetext={`${completedCount} of ${routines.length} routines completed (${pct}%)`}
              value={completedCount}
              max={Math.max(1, routines.length)}
              className="h-2 w-28 overflow-hidden rounded-full accent-[var(--accent-pine)]"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by time of day">
          {TIME_FILTERS.map((filter) => {
            const active = timeFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                aria-pressed={active}
                onClick={() => setTimeFilter(filter.id)}
                className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[var(--accent-pine)] text-white"
                    : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      <ul className="space-y-3">
        {visible.map((routine) => (
          <li key={routine.id}>
            <Card
              className={`p-4 transition-colors ${
                routine.completed ? "border-[var(--accent-pine)]/40 bg-[var(--accent-pine-tint)]/35" : ""
              }`}
            >
              <div className="flex items-start gap-3.5">
                <button
                  type="button"
                  disabled={busy}
                  aria-pressed={routine.completed}
                  aria-label={`${routine.completed ? "Mark incomplete" : "Mark complete"}: ${routine.title}`}
                  onClick={() => onToggleRoutine(routine.id)}
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    routine.completed
                      ? "border-[var(--accent-pine)] bg-[var(--accent-pine)] text-white"
                      : "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:border-[var(--accent-pine)]"
                  }`}
                >
                  {routine.completed ? (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Circle className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3
                      className={`text-sm font-semibold ${
                        routine.completed
                          ? "text-[var(--ink-secondary)] line-through"
                          : "text-[var(--ink-primary)]"
                      }`}
                    >
                      {routine.title}
                    </h3>
                    {routine.recommended && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-pine-tint)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-pine)]">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        Priority for home
                      </span>
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {routine.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <TagPill>{routine.timeOfDay}</TagPill>
                    <TagPill>{routine.effort}</TagPill>
                    {routine.co2SavedKgPerWeek > 0 && (
                      <TagPill>
                        <span className="tabular-nums">
                          -{routine.co2SavedKgPerWeek.toFixed(1)} kg CO₂e/wk
                        </span>
                      </TagPill>
                    )}
                    {routine.exposureReductionPct > 0 && (
                      <TagPill>
                        <span className="tabular-nums">
                          -{routine.exposureReductionPct}% zone exposure
                        </span>
                      </TagPill>
                    )}
                    <span className="text-[11px] text-[var(--ink-muted)]">
                      {routine.relevanceReason}
                    </span>
                  </div>
                </div>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
