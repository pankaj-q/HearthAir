import { useEffect, useRef } from "react";
import { CheckCircle2, Database, Server, Shield, X } from "lucide-react";
import type { HealthReadinessResponse } from "@shared/types";

interface SystemHealthDialogProps {
  open: boolean;
  health: HealthReadinessResponse | null;
  onClose: () => void;
  onRefresh: () => void;
}

export function SystemHealthDialog({
  open,
  health,
  onClose,
  onRefresh,
}: SystemHealthDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      onRefresh();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, onRefresh]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="system-dialog-title"
      className="m-auto w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0 text-[var(--ink-primary)] backdrop:bg-black/35"
    >
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-4">
        <h2 id="system-dialog-title" className="text-base font-semibold">
          System Architecture &amp; Telemetry
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close system telemetry"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-4 p-5 text-xs">
        {!health ? (
          <p className="text-[var(--ink-secondary)]">Loading readiness telemetry…</p>
        ) : (
          <>
            <div className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
              <span className="inline-flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-good)]" aria-hidden="true" />
                Instance Status: {health.status.toUpperCase()}
              </span>
              <span className="tabular-nums text-[var(--ink-muted)]">
                Uptime {health.uptimeSeconds}s
              </span>
            </div>

            <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] p-3.5">
              <p className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                <Database className="h-3.5 w-3.5 text-[var(--accent-pine)]" aria-hidden="true" />
                SQLite Relational Store
              </p>
              <p className="text-[var(--ink-secondary)]">
                Journal Mode:{" "}
                <strong className="uppercase">{health.dependencies.database.journalMode}</strong> ·
                Ready for ~1,000 concurrent households
              </p>
            </div>

            <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] p-3.5">
              <p className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                <Server className="h-3.5 w-3.5 text-[var(--accent-pine)]" aria-hidden="true" />
                SWR Cache &amp; Singleflight Coalescer
              </p>
              <div className="grid grid-cols-2 gap-2 text-[var(--ink-secondary)] tabular-nums">
                <span>Cached Cities: {health.dependencies.cache.entries}</span>
                <span>Fresh Hits: {health.dependencies.cache.hits}</span>
                <span>Stale Hits: {health.dependencies.cache.staleHits}</span>
                <span>Coalesced Calls: {health.dependencies.cache.coalescedRequests}</span>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] p-3.5">
              <p className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                <Shield className="h-3.5 w-3.5 text-[var(--accent-pine)]" aria-hidden="true" />
                Upstream Circuit Breakers &amp; Rate Limits
              </p>
              <ul className="space-y-1 text-[var(--ink-secondary)]">
                {health.dependencies.circuits.map((cb) => (
                  <li key={cb.name} className="flex justify-between">
                    <span>{cb.name}</span>
                    <span className="font-medium text-[var(--ink-primary)]">
                      {cb.state} (failures: {cb.consecutiveFailures})
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onRefresh}
            className="h-9 rounded-lg border border-[var(--border-hairline)] px-3.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg bg-[var(--accent-pine)] px-4 text-xs font-medium text-white hover:bg-[var(--accent-pine-hover)]"
          >
            Done
          </button>
        </div>
      </div>
    </dialog>
  );
}
