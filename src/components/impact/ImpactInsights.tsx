import { ArrowDownRight, Gauge, Leaf, ShieldCheck } from "lucide-react";
import type { ImpactSummary } from "@shared/types";
import { Card } from "@/components/ui/Card";

interface ImpactInsightsProps {
  impact: ImpactSummary;
  weeklyCompletions: number;
}

export function ImpactInsights({ impact, weeklyCompletions }: ImpactInsightsProps) {
  const outdoorWidth = 100;
  const indoorWidth = Math.max(
    8,
    Math.round((impact.estimatedIndoorPm25 / Math.max(1, impact.outdoorPm25)) * 100)
  );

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
          <p className="tabular-nums mt-1.5 text-2xl font-semibold text-[var(--ink-primary)]">
            -{impact.estimatedIndoorReductionPct}%
          </p>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            Est. indoor PM2.5:{" "}
            <strong className="tabular-nums text-[var(--ink-primary)]">
              {impact.estimatedIndoorPm25} µg/m³
            </strong>
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
            <span>Weekly Emissions Avoided</span>
            <Leaf className="h-4 w-4 text-[var(--accent-pine)]" aria-hidden="true" />
          </div>
          <p className="tabular-nums mt-1.5 text-2xl font-semibold text-[var(--ink-primary)]">
            {impact.weeklyCo2AvoidedKg} <span className="text-sm font-normal">kg CO₂e</span>
          </p>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            <span className="tabular-nums font-medium">{impact.weeklyPmAvoidedGrams} g</span> fine
            particulate smoke prevented
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
            <span>Smog Readiness Score</span>
            <Gauge className="h-4 w-4 text-[var(--accent-pine)]" aria-hidden="true" />
          </div>
          <p className="tabular-nums mt-1.5 text-2xl font-semibold text-[var(--ink-primary)]">
            {impact.readinessScore}
            <span className="text-sm font-normal text-[var(--ink-muted)]"> / 100</span>
          </p>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            <span className="tabular-nums font-medium">{weeklyCompletions}</span> routine
            check-ins logged over 7 days
          </p>
        </Card>
      </div>

      <Card className="space-y-4 p-5">
        <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
          Outdoor vs. Estimated Indoor Breathing Air
        </h3>

        <div className="space-y-3">
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-[var(--ink-secondary)]">Outdoor ambient PM2.5</span>
              <span className="tabular-nums font-medium text-[var(--ink-primary)]">
                {impact.outdoorPm25} µg/m³
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--border-strong)]"
                style={{ width: `${outdoorWidth}%` }}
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
            <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--accent-pine)] transition-all"
                style={{ width: `${indoorWidth}%` }}
              />
            </div>
          </div>
        </div>

        <div className="border-t border-[var(--border-hairline)] pt-4">
          <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
            What is moving the needle right now
          </h4>
          {impact.breakdown.length === 0 ? (
            <p className="text-xs text-[var(--ink-secondary)]">
              Enable an indoor air hack or check off a daily routine to see its exact contribution
              here.
            </p>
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
