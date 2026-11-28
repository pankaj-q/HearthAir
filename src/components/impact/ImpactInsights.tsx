import { ArrowDownRight, ArrowRight, Gauge, Leaf, ShieldCheck } from "lucide-react";
import type { ImpactSummary } from "@shared/types";
import { Card } from "@/components/ui/Card";

interface ImpactInsightsProps {
  impact: ImpactSummary;
  weeklyCompletions: number;
  onNavigateTab: (tab: "routines" | "hacks") => void;
}

const WHO_GUIDELINE_PM25 = 15;

export function ImpactInsights({
  impact,
  weeklyCompletions,
  onNavigateTab,
}: ImpactInsightsProps) {
  const maxRef = Math.max(WHO_GUIDELINE_PM25, impact.outdoorPm25, 1);
  const indoorWidth = Math.max(8, Math.round((impact.estimatedIndoorPm25 / maxRef) * 100));
  const whoMarkerPct = Math.min(96, Math.max(4, Math.round((WHO_GUIDELINE_PM25 / maxRef) * 100)));

  return (
    <section aria-labelledby="impact-heading" className="space-y-4">
      <div>
        <h2 id="impact-heading" className="text-lg font-semibold text-[var(--ink-primary)]">
          Clear Impact Insights
        </h2>
        <p className="text-xs text-[var(--ink-secondary)]">
          Transparent estimate of your household exposure reduction and avoided winter emissions.
        </p>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-3">
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
            <span>Indoor Exposure Drop</span>
            <ArrowDownRight className="h-4 w-4 text-[var(--accent-pine)]" aria-hidden="true" />
          </div>
          <p className="tabular-nums mt-1.5 text-2xl font-semibold text-[var(--ink-figure-blue)]">
            -{impact.estimatedIndoorReductionPct}%
          </p>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            Est. indoor PM2.5:{" "}
            <strong className="tabular-nums text-[var(--ink-figure-blue)]">
              {impact.estimatedIndoorPm25} µg/m³
            </strong>
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
            <span>Weekly Emissions Avoided</span>
            <Leaf className="h-4 w-4 text-[var(--accent-pine)]" aria-hidden="true" />
          </div>
          <p className="tabular-nums mt-1.5 text-2xl font-semibold text-[var(--ink-figure-blue)]">
            {impact.weeklyCo2AvoidedKg} <span className="text-sm font-normal text-[var(--ink-secondary)]">kg CO₂e</span>
          </p>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            <span className="tabular-nums font-medium text-[var(--ink-figure-blue)]">
              {impact.weeklyPmAvoidedGrams} g
            </span>{" "}
            fine particulate smoke prevented
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
            <span>Smog Readiness Score</span>
            <Gauge className="h-4 w-4 text-[var(--accent-pine)]" aria-hidden="true" />
          </div>
          <p className="tabular-nums mt-1.5 text-2xl font-semibold text-[var(--ink-figure-blue)]">
            {impact.readinessScore}
            <span className="text-sm font-normal text-[var(--ink-muted)]"> / 100</span>
          </p>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            <span className="tabular-nums font-medium text-[var(--ink-figure-blue)]">
              {weeklyCompletions}
            </span>{" "}
            routine check-ins logged over 7 days
          </p>
        </Card>
      </div>

      {impact.readinessScore < 60 && (
        <Card className="flex flex-col gap-3 border-[var(--accent-pine)]/35 bg-[var(--accent-pine-tint)]/35 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-[var(--accent-pine)]">
              Highest-impact next step
            </p>
            <p className="text-xs text-[var(--ink-secondary)]">
              Enable a bedroom sanctuary or DIY Corsi-Rosenthal filter to pull indoor PM2.5 closer
              to WHO 24h safe levels ({WHO_GUIDELINE_PM25} µg/m³).
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab("hacks")}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--accent-pine)] px-3 text-xs font-medium text-white hover:bg-[var(--accent-pine-hover)]"
          >
            <span>Explore Indoor Hacks</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </Card>
      )}

      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
            Outdoor vs. Estimated Indoor Breathing Air
          </h3>
          <span className="tabular-nums text-[11px] font-medium text-[var(--ink-muted)]">
            WHO 24h target: {WHO_GUIDELINE_PM25} µg/m³
          </span>
        </div>

        <div className="space-y-3">
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-[var(--ink-secondary)]">Outdoor ambient PM2.5</span>
              <span className="tabular-nums font-medium text-[var(--ink-primary)]">
                {impact.outdoorPm25} µg/m³
              </span>
            </div>
            <div className="relative h-3 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div className="h-full w-full rounded-full bg-[var(--border-strong)]" />
              <div
                title={`WHO 24h guideline: ${WHO_GUIDELINE_PM25} µg/m³`}
                style={{ left: `${whoMarkerPct}%` }}
                className="absolute bottom-0 top-0 w-0.5 bg-[var(--ink-primary)]"
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-medium text-[var(--accent-pine)]">
                Estimated indoor PM2.5 (with active protections)
              </span>
              <span className="tabular-nums font-semibold text-[var(--accent-pine)]">
                {impact.estimatedIndoorPm25} µg/m³
              </span>
            </div>
            <div className="relative h-3 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--accent-pine)] transition-all"
                style={{ width: `${indoorWidth}%` }}
              />
              <div
                title={`WHO 24h guideline: ${WHO_GUIDELINE_PM25} µg/m³`}
                style={{ left: `${whoMarkerPct}%` }}
                className="absolute bottom-0 top-0 w-0.5 bg-[var(--ink-primary)]"
              />
            </div>
          </div>
        </div>

        <div className="border-t border-[var(--border-hairline)] pt-4">
          <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
            What is moving the needle right now
          </h4>
          {impact.breakdown.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
              <span>
                Enable an indoor air hack or check off a daily routine to see its exact contribution
                here.
              </span>
              <button
                type="button"
                onClick={() => onNavigateTab("routines")}
                className="font-medium text-[var(--accent-pine)] hover:underline"
              >
                Go to Routines →
              </button>
            </div>
          ) : (
            <ul className="space-y-2">
              {impact.breakdown.map((item) => (
                <li
                  key={item.label}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                >
                  <span className="inline-flex items-center gap-2 font-medium text-[var(--ink-primary)]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-pine)]" aria-hidden="true" />
                    {item.label}
                  </span>
                  <span className="tabular-nums font-medium text-[var(--accent-pine)]">
                    {item.contributionText}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>
    </section>
  );
}
