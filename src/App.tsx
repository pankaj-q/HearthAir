import { Suspense, lazy, useState, type KeyboardEvent } from "react";
import { AlertCircle, BarChart3, CheckCircle2, CheckSquare, Sparkles } from "lucide-react";
import { SmogAssistant } from "@/components/assistant/SmogAssistant";
import { TopBar } from "@/components/layout/TopBar";
import { SmogBriefing } from "@/components/overview/SmogBriefing";
import { RoutinePlanner } from "@/components/routines/RoutinePlanner";
import { useHearthAir } from "@/hooks/useHearthAir";

const IndoorHacksLab = lazy(() =>
  import("@/components/indoor/IndoorHacksLab").then((m) => ({ default: m.IndoorHacksLab }))
);
const ImpactInsights = lazy(() =>
  import("@/components/impact/ImpactInsights").then((m) => ({ default: m.ImpactInsights }))
);
const FamilyProfileDialog = lazy(() =>
  import("@/components/modals/FamilyProfileDialog").then((m) => ({
    default: m.FamilyProfileDialog,
  }))
);
const SystemHealthDialog = lazy(() =>
  import("@/components/modals/SystemHealthDialog").then((m) => ({
    default: m.SystemHealthDialog,
  }))
);

type WorkspaceTab = "routines" | "hacks" | "impact";

const TABS: Array<{ id: WorkspaceTab; label: string; icon: typeof CheckSquare }> = [
  { id: "routines", label: "Low-Emission Routines", icon: CheckSquare },
  { id: "hacks", label: "Indoor Air Hacks", icon: Sparkles },
  { id: "impact", label: "Impact Insights", icon: BarChart3 },
];

export default function App() {
  const {
    air,
    familyState,
    messages,
    actionHints,
    assistantMode,
    health,
    loading,
    busyAction,
    assistantLoading,
    error,
    statusMessage,
    reload,
    refreshHealth,
    selectCity,
    saveProfile,
    toggleRoutine,
    toggleHack,
    askAssistant,
    clearAssistant,
  } = useHearthAir();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("routines");
  const [familyDialogOpen, setFamilyDialogOpen] = useState(false);
  const [systemDialogOpen, setSystemDialogOpen] = useState(false);
  const [localNotice, setLocalNotice] = useState<string | null>(null);

  const combinedStatus = localNotice ?? statusMessage;

  function handleNotify(msg: string) {
    setLocalNotice(msg);
    window.setTimeout(() => setLocalNotice(null), 3000);
  }

  function handleActionHintClick(hint: string) {
    const lower = hint.toLowerCase();
    if (
      lower.includes("sleep") ||
      lower.includes("mop") ||
      lower.includes("seal") ||
      lower.includes("filter") ||
      lower.includes("purifier")
    ) {
      setActiveTab("hacks");
      return;
    }
    setActiveTab("routines");
  }

  function handleTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, idx: number) {
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % TABS.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = TABS.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const targetTab = TABS[nextIdx];
      setActiveTab(targetTab.id);
      document.getElementById(`tab-${targetTab.id}`)?.focus();
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <a href="#main-content" className="visually-hidden skip-link">
        Skip to main content
      </a>

      <TopBar
        profile={familyState?.profile ?? null}
        health={health}
        onSelectCity={selectCity}
        onOpenFamilyDialog={() => setFamilyDialogOpen(true)}
        onOpenSystemDialog={() => setSystemDialogOpen(true)}
      />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 outline-none sm:px-6 sm:py-8"
      >
        {/* Centralized polite live region for confirmations */}
        <div aria-live="polite" className="mb-4 empty:mb-0">
          {combinedStatus && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-[var(--accent-pine)]/30 bg-[var(--accent-pine-tint)] px-4 py-2.5 text-xs font-medium text-[var(--accent-pine)]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{combinedStatus}</span>
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-[#a9432a]/40 bg-[#f8eae6] px-4 py-3 text-xs text-[#7a2410]"
          >
            <span className="inline-flex items-center gap-2 font-medium">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {error}
            </span>
            <button
              type="button"
              onClick={() => void reload()}
              className="rounded-md border border-[#a9432a]/30 bg-white px-2.5 py-1 font-medium text-[#7a2410]"
            >
              Retry
            </button>
          </div>
        )}

        {loading || !air || !familyState ? (
          <div
            role="status"
            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--ink-secondary)]"
          >
            Loading your family air briefing…
          </div>
        ) : (
          <div className="space-y-6">
            <SmogBriefing
              air={air}
              profile={familyState.profile}
              onOpenFamilyDialog={() => setFamilyDialogOpen(true)}
              onNotify={handleNotify}
            />

            <div className="grid gap-6 lg:grid-cols-12">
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
                        aria-controls={`panel-${tab.id}`}
                        tabIndex={isActive ? 0 : -1}
                        onKeyDown={(e) => handleTabKeyDown(e, idx)}
                        onClick={() => setActiveTab(tab.id)}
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

                <div
                  id={`panel-${activeTab}`}
                  role="tabpanel"
                  aria-labelledby={`tab-${activeTab}`}
                >
                  {activeTab === "routines" && (
                    <RoutinePlanner
                      routines={familyState.routines}
                      busy={busyAction}
                      onToggleRoutine={toggleRoutine}
                    />
                  )}

                  {activeTab === "hacks" && (
                    <Suspense
                      fallback={
                        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-xs text-[var(--ink-secondary)]">
                          Loading indoor air hacks…
                        </div>
                      }
                    >
                      <IndoorHacksLab
                        activeHackIds={familyState.activeHackIds}
                        busy={busyAction}
                        onToggleHack={toggleHack}
                      />
                    </Suspense>
                  )}

                  {activeTab === "impact" && (
                    <Suspense
                      fallback={
                        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-xs text-[var(--ink-secondary)]">
                          Loading impact insights…
                        </div>
                      }
                    >
                      <ImpactInsights
                        impact={familyState.impact}
                        weeklyCompletions={familyState.weeklyCompletions}
                        onNavigateTab={(tab) => setActiveTab(tab)}
                      />
                    </Suspense>
                  )}
                </div>
              </div>

              <div className="lg:col-span-4">
                <SmogAssistant
                  cityName={familyState.profile.cityName}
                  messages={messages}
                  actionHints={actionHints}
                  mode={assistantMode}
                  loading={assistantLoading}
                  onAsk={askAssistant}
                  onClear={clearAssistant}
                  onSelectActionHint={handleActionHintClick}
                />
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-[var(--ink-muted)] sm:px-6">
          <span>
            HearthAir · Practical air-quality guidance only — follow your clinician&apos;s advice
            for respiratory conditions.
          </span>
          <span>
            Air quality data by{" "}
            <a
              href="https://open-meteo.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-[var(--border-strong)] underline-offset-2 hover:text-[var(--ink-primary)]"
            >
              Open-Meteo
            </a>
          </span>
        </div>
      </footer>

      {familyState && familyDialogOpen && (
        <Suspense fallback={null}>
          <FamilyProfileDialog
            open={familyDialogOpen}
            profile={familyState.profile}
            busy={busyAction}
            onClose={() => setFamilyDialogOpen(false)}
            onSave={saveProfile}
          />
        </Suspense>
      )}

      {systemDialogOpen && (
        <Suspense fallback={null}>
          <SystemHealthDialog
            open={systemDialogOpen}
            health={health}
            onClose={() => setSystemDialogOpen(false)}
            onRefresh={refreshHealth}
          />
        </Suspense>
      )}
    </div>
  );
}
