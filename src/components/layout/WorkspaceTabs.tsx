import { type KeyboardEvent, type ReactNode } from "react";
import { BarChart3, CheckSquare, Sparkles } from "lucide-react";

export type WorkspaceTab = "routines" | "hacks" | "impact";

interface WorkspaceTabsProps {
  activeTab: WorkspaceTab;
  onChangeTab: (tab: WorkspaceTab) => void;
  children: ReactNode;
}

const TABS: Array<{ id: WorkspaceTab; label: string; icon: typeof CheckSquare }> = [
  { id: "routines", label: "Low-Emission Routines", icon: CheckSquare },
  { id: "hacks", label: "Indoor Air Hacks", icon: Sparkles },
  { id: "impact", label: "Impact Insights", icon: BarChart3 },
];

/**
 * Accessible WAI-ARIA tablist and tabpanel container supporting arrow, Home, and End keys.
 */
export function WorkspaceTabs({ activeTab, onChangeTab, children }: WorkspaceTabsProps) {
  function handleTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, idx: number) {
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % TABS.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = TABS.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const targetTab = TABS[nextIdx];
      onChangeTab(targetTab.id);
      document.getElementById(`tab-${targetTab.id}`)?.focus();
    }
  }

  return (
    <div className="space-y-5 lg:col-span-8">
      <div
        role="tablist"
        aria-label="Household Action Sections"
        className="flex gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5"
      >
        {TABS.map((tab, idx) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={isActive ? `panel-${tab.id}` : undefined}
              tabIndex={isActive ? 0 : -1}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              onClick={() => onChangeTab(tab.id)}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                isActive
                  ? "bg-[var(--accent-pine)] text-white"
                  : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div id={`panel-${activeTab}`} role="tabpanel" aria-labelledby={`tab-${activeTab}`}>
        {children}
      </div>
    </div>
  );
}
