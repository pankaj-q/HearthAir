import { useState } from "react";
import { AlertCircle, BarChart3, CheckCircle2, CheckSquare, Sparkles } from "lucide-react";
import { SmogAssistant } from "@/components/assistant/SmogAssistant";
import { ImpactInsights } from "@/components/impact/ImpactInsights";
import { IndoorHacksLab } from "@/components/indoor/IndoorHacksLab";
import { TopBar } from "@/components/layout/TopBar";
import { FamilyProfileDialog } from "@/components/modals/FamilyProfileDialog";
import { SystemHealthDialog } from "@/components/modals/SystemHealthDialog";
import { SmogBriefing } from "@/components/overview/SmogBriefing";
import { RoutinePlanner } from "@/components/routines/RoutinePlanner";
import { useHearthAir } from "@/hooks/useHearthAir";

type WorkspaceTab = "routines" | "hacks" | "impact";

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

  return (
    <div className="min-h-screen flex flex-col">
      <TopBar
        profile={familyState?.profile ?? null}
        health={health}
        onSelectCity={selectCity}
        onOpenFamilyDialog={() => setFamilyDialogOpen(true)}
        onOpenSystemDialog={() => setSystemDialogOpen(true)}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {/* Centralized polite live region for confirmations */}
        <div aria-live="polite" className="mb-4 empty:mb-0">
          {statusMessage && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-[var(--accent-pine)]/30 bg-[var(--accent-pine-tint)] px-4 py-2.5 text-xs font-medium text-[var(--accent-pine)]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{statusMessage}</span>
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
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--ink-secondary)]">
            Loading your family air briefing…
          </div>
        ) : (
          <div className="space-y-6">
            <SmogBriefing
              air={air}
              profile={familyState.profile}
              onOpenFamilyDialog={() => setFamilyDialogOpen(true)}
            />

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-8">
                <nav
                  aria-label="Household Action Sections"
                  className="flex gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5"
                >
                  {[
                    { id: "routines" as const, label: "Low-Emission Routines", icon: CheckSquare },
                    { id: "hacks" as const, label: "Indoor Air Hacks", icon: Sparkles },
                    { id: "impact" as const, label: "Impact Insights", icon: BarChart3 },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        aria-current={isActive ? "page" : undefined}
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
                </nav>

                {activeTab === "routines" && (
                  <RoutinePlanner
                    routines={familyState.routines}
                    busy={busyAction}
                    onToggleRoutine={toggleRoutine}
                  />
                )}

                {activeTab === "hacks" && (
                  <IndoorHacksLab
                    activeHackIds={familyState.activeHackIds}
                    busy={busyAction}
                    onToggleHack={toggleHack}
                  />
                )}

                {activeTab === "impact" && (
                  <ImpactInsights
                    impact={familyState.impact}
                    weeklyCompletions={familyState.weeklyCompletions}
                    onNavigateTab={(tab) => setActiveTab(tab)}
                  />
                )}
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

      {familyState && (
        <FamilyProfileDialog
          open={familyDialogOpen}
          profile={familyState.profile}
          busy={busyAction}
          onClose={() => setFamilyDialogOpen(false)}
          onSave={saveProfile}
        />
      )}

      <SystemHealthDialog
        open={systemDialogOpen}
        health={health}
        onClose={() => setSystemDialogOpen(false)}
        onRefresh={refreshHealth}
      />
    </div>
  );
}
