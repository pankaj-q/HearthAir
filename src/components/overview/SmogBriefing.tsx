import { useState } from "react";
import { Check, Clock, Copy, Home, Shield, SlidersHorizontal, Sparkles } from "lucide-react";
import { computeVentilationWindow, getAqiGuidance } from "@shared/aqi";
import type { AirSnapshot, FamilyProfile } from "@shared/types";
import { SeverityBadge, TagPill } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

interface SmogBriefingProps {
  air: AirSnapshot;
  profile: FamilyProfile;
  onOpenFamilyDialog: () => void;
  onNotify?: (message: string) => void;
}

const HEATING_LABELS: Record<FamilyProfile["heatingSource"], string> = {
  electric: "Electric / heat pump",
  gas: "Gas heating",
  wood_or_pellet: "Wood / pellet fire",
  district: "District heat",
};

const COMMUTE_LABELS: Record<FamilyProfile["commuteMode"], string> = {
  car_mixed: "Car commute",
  ev_or_carpool: "EV / carpool",
  walk_transit: "Walk / transit",
  work_from_home: "Home-based",
};

export function SmogBriefing({
  air,
  profile,
  onOpenFamilyDialog,
  onNotify,
}: SmogBriefingProps) {
  const currentHour = new Date().getHours();
  const [selectedHour, setSelectedHour] = useState<number>(currentHour);
  const [copied, setCopied] = useState(false);

  const hasSensitive = profile.kidsCount > 0 || profile.hasAsthmaOrElderly;
  const guidance = getAqiGuidance(air.severity, hasSensitive);
  const ventilation = computeVentilationWindow(air.hourly);
  const maxHourlyPm = Math.max(40, ...air.hourly.map((h) => h.pm25));

  const inspectedPoint =
    air.hourly.find((h) => h.hour24 === selectedHour) ?? air.hourly[0] ?? null;

  async function handleCopyBriefing() {
    const summaryText = [
      `HearthAir Daily Briefing — ${air.cityName}`,
      `Status: ${guidance.label} (PM2.5 ${Math.round(air.pm25)} µg/m³, US AQI ${air.usAqi})`,
      `Action: ${guidance.shortAction}`,
      `Cleanest window: ${ventilation.bestWindowLabel}`,
      `Mask note: ${guidance.maskAdvice}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      onNotify?.(`Copied ${air.cityName} family briefing to clipboard.`);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify?.("Clipboard unavailable in this browser.");
    }
  }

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
            <p className="tabular-nums mt-0.5 text-xl font-semibold text-[var(--ink-figure-blue)]">
              {Math.round(air.pm25)}
              <span className="ml-1 text-xs font-normal text-[var(--ink-muted)]">µg/m³</span>
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--ink-muted)]">
              US AQI
            </p>
            <p className="tabular-nums mt-0.5 text-xl font-semibold text-[var(--ink-figure-blue)]">
              {air.usAqi}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--ink-muted)]">
              NO₂
            </p>
            <p className="tabular-nums mt-0.5 text-xl font-semibold text-[var(--ink-figure-blue)]">
              {Math.round(air.no2)}
              <span className="ml-1 text-xs font-normal text-[var(--ink-muted)]">µg</span>
            </p>
          </div>
        </div>
      </div>

      {/* Visible Household Context Strip */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2 text-[var(--ink-secondary)]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-primary)]">
            <Home className="h-3.5 w-3.5 text-[var(--accent-pine)]" aria-hidden="true" />
            Tailored for:
          </span>
          <span>
            {profile.kidsCount === 0
              ? "No kids"
              : `${profile.kidsCount} ${profile.kidsCount === 1 ? "child" : "children"}`}
          </span>
          <span aria-hidden="true">·</span>
          <span>{HEATING_LABELS[profile.heatingSource]}</span>
          <span aria-hidden="true">·</span>
          <span>{COMMUTE_LABELS[profile.commuteMode]}</span>
          <span aria-hidden="true">·</span>
          <span>{profile.hasHepaPurifier ? "HEPA purifier active" : "No HEPA purifier"}</span>
          {profile.hasAsthmaOrElderly && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[var(--accent-pine)]">Respiratory care</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void handleCopyBriefing()}
            className="inline-flex items-center gap-1 font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            {copied ? (
              <Check className="h-3 w-3 text-[var(--accent-pine)]" aria-hidden="true" />
            ) : (
              <Copy className="h-3 w-3" aria-hidden="true" />
            )}
            <span>{copied ? "Copied" : "Share briefing"}</span>
          </button>
          <button
            type="button"
            onClick={onOpenFamilyDialog}
            className="inline-flex items-center gap-1 font-medium text-[var(--accent-pine)] hover:underline"
          >
            <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
            <span>Edit setup</span>
          </button>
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
            {air.hourly.slice(0, 24).map((point) => {
              const heightPct = Math.max(16, Math.round((point.pm25 / maxHourlyPm) * 100));
              const inCleanWindow =
                point.hour24 >= ventilation.bestStartHour &&
                point.hour24 < ventilation.bestEndHour;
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
      </div>
    </Card>
  );
}
