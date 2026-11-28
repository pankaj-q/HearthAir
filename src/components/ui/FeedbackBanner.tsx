import { AlertCircle, CheckCircle2 } from "lucide-react";

interface FeedbackBannerProps {
  statusMessage: string | null;
  error: string | null;
  onRetry?: () => void;
}

/**
 * Renders centralized polite status confirmations and assertive error alerts.
 */
export function FeedbackBanner({ statusMessage, error, onRetry }: FeedbackBannerProps) {
  return (
    <>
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
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="rounded-md border border-[#a9432a]/30 bg-white px-2.5 py-1 font-medium text-[#7a2410]"
            >
              Retry
            </button>
          )}
        </div>
      )}
    </>
  );
}
