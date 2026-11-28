import { useState } from "react";
import { Check, Clock, Copy, Home, Shield, SlidersHorizontal } from "lucide-react";
import { computeVentilationWindow, getAqiGuidance } from "@shared/aqi";
import type { AirSnapshot, FamilyProfile } from "@shared/types";
import { HourlySmogCurve } from "@/components/overview/HourlySmogCurve";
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

/**
 * Daily winter smog briefing displaying live pollutant metrics, household context, and ventilation timing.
 */
export function SmogBriefing({
  air,
  profile,
  onOpenFamilyDialog,
  onNotify,
}: SmogBriefingProps) {
  const [copied, setCopied] = useState(false);

  const hasSensitive = profile.kidsCount > 0 || profile.hasAsthmaOrElderly;
  const guidance = getAqiGuidance(air.severity, hasSensitive);
  const ventilation = computeVentilationWindow(air.hourly);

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

        <HourlySmogCurve hourly={air.hourly} ventilation={ventilation} />
      </div>
    </Card>
  );
}
