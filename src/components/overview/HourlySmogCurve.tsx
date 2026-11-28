import { useState } from "react";
import { Sparkles } from "lucide-react";
import type { HourlyAirPoint, VentilationWindow } from "@shared/types";

interface HourlySmogCurveProps {
  hourly: HourlyAirPoint[];
  ventilation: VentilationWindow;
}

/**
 * Interactive 24-hour PM2.5 curve highlighting the current hour and cleanest ventilation slot.
 */
export function HourlySmogCurve({ hourly, ventilation }: HourlySmogCurveProps) {
  const currentHour = new Date().getHours();
  const [selectedHour, setSelectedHour] = useState<number>(currentHour);

  const maxHourlyPm = Math.max(40, ...hourly.map((h) => h.pm25));
  const inspectedPoint = hourly.find((h) => h.hour24 === selectedHour) ?? hourly[0] ?? null;

  return (
    <div className="lg:col-span-7">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
        <span className="inline-flex items-center gap-1 font-medium text-[var(--ink-secondary)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent-pine)]" aria-hidden="true" />
          {inspectedPoint ? (
            <span className="tabular-nums">
              {inspectedPoint.hour24 === currentHour ? "Now · " : ""}
              {inspectedPoint.hourLabel}:{" "}
              <strong className="text-[var(--ink-figure-blue)]">
                {Math.round(inspectedPoint.pm25)} µg/m³
              </strong>{" "}
              (AQI {inspectedPoint.usAqi})
            </span>
          ) : (
            "24-Hour Smog Curve"
          )}
        </span>

        <div className="flex items-center gap-3 text-[11px]">
          <span className="inline-flex items-center gap-1">
            <span
              className="inline-block h-2 w-2 rounded-full bg-[var(--ink-primary)]"
              aria-hidden="true"
            />
            Now
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              className="inline-block h-2 w-2 rounded-sm bg-[var(--accent-pine)]"
              aria-hidden="true"
            />
            Cleanest window
          </span>
          <span className="tabular-nums hidden sm:inline">
            Peak {Math.round(maxHourlyPm)} µg/m³
          </span>
        </div>
      </div>

      <div
        className="flex h-16 items-end gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 pb-2 pt-3"
        role="group"
        aria-label="Hourly PM2.5 curve. Select an hour to inspect."
      >
        {hourly.slice(0, 24).map((point) => {
          const heightPct = Math.max(16, Math.round((point.pm25 / maxHourlyPm) * 100));
          const inCleanWindow =
            point.hour24 >= ventilation.bestStartHour && point.hour24 < ventilation.bestEndHour;
          const isNow = point.hour24 === currentHour;
          const isSelected = point.hour24 === selectedHour;

          return (
            <button
              key={point.hour24}
              type="button"
              aria-pressed={isSelected}
              aria-label={`${point.hourLabel}: ${Math.round(point.pm25)} µg/m³, US AQI ${point.usAqi}${isNow ? " (current hour)" : ""}`}
              onMouseEnter={() => setSelectedHour(point.hour24)}
              onFocus={() => setSelectedHour(point.hour24)}
              onClick={() => setSelectedHour(point.hour24)}
              className="group relative flex h-full flex-1 items-end focus-visible:outline-offset-1"
            >
              {isNow && (
                <span
                  className="absolute -top-1.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-[var(--ink-primary)]"
                  aria-hidden="true"
                />
              )}
              <span
                style={{ height: `${heightPct}%` }}
                className={`w-full rounded-sm transition-colors ${
                  inCleanWindow
                    ? "bg-[var(--accent-pine)]"
                    : isSelected
                      ? "bg-[var(--ink-secondary)]"
                      : "bg-[var(--border-strong)]/70 group-hover:bg-[var(--ink-muted)]"
                }`}
              />
            </button>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-[var(--ink-muted)] tabular-nums">
        <span>00:00</span>
        <span>06:00</span>
        <span>12:00</span>
        <span>18:00</span>
        <span>23:00</span>
      </div>
    </div>
  );
}
