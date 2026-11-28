import { Activity, SlidersHorizontal, Wind } from "lucide-react";
import type { CityPreset, FamilyProfile, HealthReadinessResponse } from "@shared/types";
import { CitySelector } from "@/components/layout/CitySelector";

interface TopBarProps {
  profile: FamilyProfile | null;
  health: HealthReadinessResponse | null;
  onSelectCity: (city: CityPreset) => void;
  onOpenFamilyDialog: () => void;
  onOpenSystemDialog: () => void;
}

/**
 * Application top bar housing branding, city selection, and household/system triggers.
 */
export function TopBar({
  profile,
  health,
  onSelectCity,
  onOpenFamilyDialog,
  onOpenSystemDialog,
}: TopBarProps) {
  return (
    <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent-pine)] text-white"
              aria-hidden="true"
            >
              <Wind className="h-5 w-5" />
            </span>
            <div>
              <p className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
                HearthAir
              </p>
              <p className="text-xs text-[var(--ink-muted)]">Winter Smog Family Assistant</p>
            </div>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={onOpenFamilyDialog}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Household</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CitySelector profile={profile} onSelectCity={onSelectCity} />

          <button
            type="button"
            onClick={onOpenFamilyDialog}
            className="hidden h-9 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)] lg:inline-flex"
          >
            <SlidersHorizontal
              className="h-3.5 w-3.5 text-[var(--accent-pine)]"
              aria-hidden="true"
            />
            <span>Household Setup</span>
          </button>

          <button
            type="button"
            onClick={onOpenSystemDialog}
            title="View caching, rate limits, and database health"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--border-strong)]"
          >
            <Activity
              className={`h-3.5 w-3.5 ${
                health?.status === "ready"
                  ? "text-[var(--status-good)]"
                  : "text-[var(--ink-muted)]"
              }`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">System</span>
          </button>
        </div>
      </div>
    </header>
  );
}
