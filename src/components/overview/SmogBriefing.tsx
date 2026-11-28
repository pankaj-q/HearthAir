import { Clock, Shield, Sparkles } from "lucide-react";
import { computeVentilationWindow, getAqiGuidance } from "@shared/aqi";
import type { AirSnapshot, FamilyProfile } from "@shared/types";
import { SeverityBadge, TagPill } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

interface SmogBriefingProps {
  air: AirSnapshot;
  profile: FamilyProfile;
}

export function SmogBriefing({ air, profile }: SmogBriefingProps) {
  const hasSensitive = profile.kidsCount > 0 || profile.hasAsthmaOrElderly;
  const guidance = getAqiGuidance(air.severity, hasSensitive);
  const ventilation = computeVentilationWindow(air.hourly);
  const maxHourlyPm = Math.max(40, ...air.hourly.map((h) => h.pm25));

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={air.severity} label={guidance.label} />
            <TagPill>{air.cityName}</TagPill>
            <TagPill>
              Source: {air.source === "open-meteo" ? "Live Open-Meteo" : air.source}
            </TagPill>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
            {guidance.shortAction}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)]">
            {guidance.outdoorAdvice}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 sm:min-w-[270px]">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--ink-muted)]">
              PM2.5
            </p>
            <p className="tabular-nums mt-0.5 text-xl font-semibold text-[var(--ink-primary)]">
              {Math.round(air.pm25)}
              <span className="ml-1 text-xs font-normal text-[var(--ink-muted)]">µg/m³</span>
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--ink-muted)]">
              US AQI
            </p>
            <p className="tabular-nums mt-0.5 text-xl font-semibold text-[var(--ink-primary)]">
              {air.usAqi}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--ink-muted)]">
              NO₂
            </p>
            <p className="tabular-nums mt-0.5 text-xl font-semibold text-[var(--ink-primary)]">
              {Math.round(air.no2)}
              <span className="ml-1 text-xs font-normal text-[var(--ink-muted)]">µg</span>
            </p>
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-4 border-t border-[var(--border-hairline)] pt-5 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--accent-pine)]">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ventilation Window · {ventilation.bestWindowLabel}</span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            {ventilation.summary}
          </p>
          <div className="flex items-center gap-2 pt-1 text-xs text-[var(--ink-secondary)]">
            <Shield className="h-3.5 w-3.5 shrink-0 text-[var(--accent-pine)]" aria-hidden="true" />
            <span>
              <strong>Mask guidance:</strong> {guidance.maskAdvice}
            </span>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="mb-2 flex items-center justify-between text-xs text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1 font-medium text-[var(--ink-secondary)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-pine)]" aria-hidden="true" />
              24-Hour Smog Curve (lowest window highlighted)
            </span>
            <span className="tabular-nums">Peak {Math.round(maxHourlyPm)} µg/m³</span>
          </div>
          <div
            className="flex h-16 items-end gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 pb-2 pt-3"
            role="img"
            aria-label={`Hourly PM2.5 curve. Cleanest window is ${ventilation.bestWindowLabel}.`}
          >
            {air.hourly.slice(0, 24).map((point) => {
              const heightPct = Math.max(14, Math.round((point.pm25 / maxHourlyPm) * 100));
              const inCleanWindow =
                point.hour24 >= ventilation.bestStartHour &&
                point.hour24 < ventilation.bestEndHour;
              return (
                <div
                  key={point.hour24}
                  title={`${point.hourLabel}: ${Math.round(point.pm25)} µg/m³ (AQI ${point.usAqi})`}
                  className="flex h-full flex-1 items-end"
                >
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full rounded-sm transition-all ${
                      inCleanWindow
                        ? "bg-[var(--accent-pine)]"
                        : "bg-[var(--border-strong)]/70"
                    }`}
                  />
                </div>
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
      </div>
    </Card>
  );
}
