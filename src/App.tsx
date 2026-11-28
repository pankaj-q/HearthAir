import { useEffect, useState } from "react";
import { ShieldCheck, Wind, Sparkles, BarChart3, CheckCircle2, AlertCircle } from "lucide-react";
import type { HealthReadinessResponse } from "@shared/types";

export default function App() {
  const [health, setHealth] = useState<HealthReadinessResponse | null>(null);
  const [apiError, setApiError] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/health/ready")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("API unavailable"))))
      .then((data: HealthReadinessResponse) => {
        if (active) setHealth(data);
      })
      .catch(() => {
        if (active) setApiError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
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
              <p className="text-xs text-[var(--ink-muted)]">
                Winter Smog Family Assistant
              </p>
            </div>
          </div>

          <div
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)]"
            aria-live="polite"
          >
            {health?.status === "ready" ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--status-good)]" aria-hidden="true" />
                <span>
                  API Ready · SQLite ({health.dependencies.database.journalMode.toUpperCase()})
                </span>
              </>
            ) : apiError ? (
              <>
                <AlertCircle className="h-3.5 w-3.5 text-[var(--status-unhealthy)]" aria-hidden="true" />
                <span>API Offline</span>
              </>
            ) : (
              <span>Checking system readiness…</span>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <section className="mb-8 max-w-2xl">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
            Breathe easier through winter inversion days.
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
            Boilerplate workspace initialized with clean domain contracts, stateless Hono API,
            and WAL-enabled SQLite persistence. Ready to wire modules in Step 2.
          </p>
        </section>

        <section
          aria-label="Planned Assistant Modules"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {[
            {
              icon: Wind,
              title: "Daily Smog Briefing",
              summary: "Cached city AQI, PM2.5 severity, and safe ventilation windows.",
            },
            {
              icon: ShieldCheck,
              title: "Low-Emission Routines",
              summary: "Practical school-run, heating, and cooking swaps tailored to your home.",
            },
            {
              icon: Sparkles,
              title: "Indoor Air Hacks",
              summary: "Zero-cost and budget DIY filtration guides organized by room.",
            },
            {
              icon: BarChart3,
              title: "Clear Impact Insights",
              summary: "Transparent PM2.5 exposure reduction and weekly CO2e avoided.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
              >
                <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent-pine-tint)] text-[var(--accent-pine)]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h2 className="text-sm font-semibold text-[var(--ink-primary)]">{item.title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {item.summary}
                </p>
              </article>
            );
          })}
        </section>
      </main>

      <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 text-xs text-[var(--ink-muted)] sm:px-6">
          <span>HearthAir · Boilerplate v0.1.0</span>
          <span>Stateless API + SQLite WAL · Ready for ~1,000 households</span>
        </div>
      </footer>
    </div>
  );
}
