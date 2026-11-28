import { useMemo, useState } from "react";
import { Check, Plus, ShieldCheck } from "lucide-react";
import { INDOOR_HACKS, filterIndoorHacks } from "@shared/indoorHacks";
import type { HackCostTier, HackRoomFocus } from "@shared/types";
import { TagPill } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

interface IndoorHacksLabProps {
  activeHackIds: string[];
  busy: boolean;
  onToggleHack: (hackId: string) => void;
}

const COST_FILTERS: Array<{ id: "all" | HackCostTier; label: string }> = [
  { id: "all", label: "All Budgets" },
  { id: "zero_cost", label: "Zero-Cost" },
  { id: "low_cost", label: "Low-Cost (<$65)" },
];

const ROOM_FILTERS: Array<{ id: HackRoomFocus; label: string }> = [
  { id: "all", label: "All Zones" },
  { id: "bedroom", label: "Bedroom" },
  { id: "kitchen", label: "Kitchen" },
  { id: "entryway", label: "Entryway" },
  { id: "commute", label: "Commute" },
];

export function IndoorHacksLab({ activeHackIds, busy, onToggleHack }: IndoorHacksLabProps) {
  const [costFilter, setCostFilter] = useState<"all" | HackCostTier>("all");
  const [roomFilter, setRoomFilter] = useState<HackRoomFocus>("all");

  const activeSet = useMemo(() => new Set(activeHackIds), [activeHackIds]);
  const filtered = useMemo(
    () =>
      filterIndoorHacks(INDOOR_HACKS, {
        costTier: costFilter,
        room: roomFilter,
      }),
    [costFilter, roomFilter]
  );

  return (
    <section aria-labelledby="hacks-heading" className="space-y-4">
      <div className="space-y-3">
        <div>
          <h2 id="hacks-heading" className="text-lg font-semibold text-[var(--ink-primary)]">
            Indoor Air Hacks Lab
          </h2>
          <p className="text-xs text-[var(--ink-secondary)]">
            Evidence-based home interventions that cut indoor PM2.5 without expensive gear.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by budget">
            {COST_FILTERS.map((f) => {
              const active = costFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCostFilter(f.id)}
                  className={`h-8 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[var(--accent-pine)] text-white"
                      : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <span className="hidden h-4 w-px bg-[var(--border-hairline)] sm:inline-block" aria-hidden="true" />

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by room">
            {ROOM_FILTERS.map((r) => {
              const active = roomFilter === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRoomFilter(r.id)}
                  className={`h-8 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[var(--ink-primary)] text-white"
                      : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="p-6 text-center text-xs text-[var(--ink-secondary)]">
          No indoor hacks match those filters. Try switching back to All Budgets or All Zones.
        </Card>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2">
          {filtered.map((hack) => {
            const isActive = activeSet.has(hack.id);
            return (
              <Card
                key={hack.id}
                className={`flex flex-col justify-between p-4 ${
                  isActive ? "border-[var(--accent-pine)]/50 bg-[var(--accent-pine-tint)]/30" : ""
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                      {hack.title}
                    </h3>
                    <span className="tabular-nums shrink-0 rounded-md bg-[var(--accent-pine-tint)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-pine)]">
                      -{hack.estimatedReductionPct}% PM2.5
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {hack.summary}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    <TagPill>{hack.costLabel}</TagPill>
                    <TagPill>{hack.room}</TagPill>
                  </div>

                  <details className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs">
                    <summary className="cursor-pointer font-medium text-[var(--ink-primary)]">
                      How to set this up ({hack.steps.length} steps)
                    </summary>
                    <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-[var(--ink-secondary)]">
                      {hack.steps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                    <p className="mt-2 border-t border-[var(--border-hairline)] pt-2 text-[11px] text-[var(--ink-muted)]">
                      <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-[var(--accent-pine)]" aria-hidden="true" />
                      {hack.scienceNote}
                    </p>
                  </details>
                </div>

                <div className="mt-4 pt-2">
                  <button
                    type="button"
                    disabled={busy}
                    aria-pressed={isActive}
                    onClick={() => onToggleHack(hack.id)}
                    className={`inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isActive
                        ? "bg-[var(--accent-pine)] text-white hover:bg-[var(--accent-pine-hover)]"
                        : "border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    {isActive ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Active in our home</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Enable in our home</span>
                      </>
                    )}
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
