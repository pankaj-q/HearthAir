import { Suspense, lazy, useState } from "react";
import { SmogAssistant } from "@/components/assistant/SmogAssistant";
import { Footer } from "@/components/layout/Footer";
import { TopBar } from "@/components/layout/TopBar";
import { WorkspaceTabs, type WorkspaceTab } from "@/components/layout/WorkspaceTabs";
import { SmogBriefing } from "@/components/overview/SmogBriefing";
import { RoutinePlanner } from "@/components/routines/RoutinePlanner";
import { FeedbackBanner } from "@/components/ui/FeedbackBanner";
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

function TabFallback({ label }: { label: string }) {
  return (
    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-xs text-[var(--ink-secondary)]">
      {label}
    </div>
  );
}

/**
 * Root composition component for the HearthAir winter smog family assistant.
 */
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

  function handleNotify(msg: string) {
    setLocalNotice(msg);
    window.setTimeout(() => setLocalNotice(null), 3000);
  }

  function handleActionHintClick(hint: string) {
    const lower = hint.toLowerCase();
    const isHackHint = ["sleep", "mop", "seal", "filter", "purifier"].some((kw) =>
      lower.includes(kw)
    );
    setActiveTab(isHackHint ? "hacks" : "routines");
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
        <FeedbackBanner
          statusMessage={localNotice ?? statusMessage}
          error={error}
          onRetry={() => void reload()}
        />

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
              <WorkspaceTabs activeTab={activeTab} onChangeTab={setActiveTab}>
                {activeTab === "routines" && (
                  <RoutinePlanner
                    routines={familyState.routines}
                    busy={busyAction}
                    onToggleRoutine={toggleRoutine}
                  />
                )}

                {activeTab === "hacks" && (
                  <Suspense fallback={<TabFallback label="Loading indoor air hacks…" />}>
                    <IndoorHacksLab
                      activeHackIds={familyState.activeHackIds}
                      busy={busyAction}
                      onToggleHack={toggleHack}
                    />
                  </Suspense>
                )}

                {activeTab === "impact" && (
                  <Suspense fallback={<TabFallback label="Loading impact insights…" />}>
                    <ImpactInsights
                      impact={familyState.impact}
                      weeklyCompletions={familyState.weeklyCompletions}
                      onNavigateTab={setActiveTab}
                    />
                  </Suspense>
                )}
              </WorkspaceTabs>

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

      <Footer />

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
