import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { MessageSquare, Send, Sparkles, Trash2 } from "lucide-react";
import type { AssistantHistoryItem } from "@shared/types";
import { Card } from "@/components/ui/Card";

interface SmogAssistantProps {
  cityName: string;
  messages: AssistantHistoryItem[];
  actionHints: string[];
  mode: "gemini" | "deterministic";
  loading: boolean;
  onAsk: (question: string) => void;
  onClear: () => void;
  onSelectActionHint: (hint: string) => void;
}

const QUICK_PROMPTS = [
  "Is it safe for a kids' walk right now?",
  "Best time to open windows today?",
  "How do I cut cooking smoke indoors?",
  "Bedroom setup without a HEPA purifier?",
];

export function SmogAssistant({
  cityName,
  messages,
  actionHints,
  mode,
  loading,
  onAsk,
  onClear,
  onSelectActionHint,
}: SmogAssistantProps) {
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    endRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "nearest",
    });
  }, [messages.length, loading]);

  function submitQuestion() {
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    setInput("");
    onAsk(trimmed);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submitQuestion();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // Respect IME composition before treating Enter as submit
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitQuestion();
    }
  }

  return (
    <aside aria-labelledby="assistant-heading" className="lg:sticky lg:top-6">
      <Card className="flex flex-col p-5">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
          <div className="flex items-center gap-2">
            <span
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-pine-tint)] text-[var(--accent-pine)]"
              aria-hidden="true"
            >
              <MessageSquare className="h-4 w-4" />
            </span>
            <div>
              <h2 id="assistant-heading" className="text-sm font-semibold text-[var(--ink-primary)]">
                Family Smog Advisor
              </h2>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Grounded in {cityName} AQI &amp; your home
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span
              title={
                mode === "gemini"
                  ? "Powered by Gemini 4 Hydrogen"
                  : "Instant private local reasoning engine"
              }
              className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]"
            >
              {mode === "gemini" ? "Gemini 4" : "Local Engine"}
            </span>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                aria-label="Clear conversation"
                title="Clear conversation"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="mb-3 flex flex-wrap gap-1.5">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={loading}
              onClick={() => onAsk(prompt)}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-left text-[11px] font-medium text-[var(--ink-secondary)] hover:border-[var(--accent-pine)] hover:text-[var(--ink-primary)]"
            >
              {prompt}
            </button>
          ))}
        </div>

        <div
          className="mb-3 max-h-80 min-h-[180px] space-y-2.5 overflow-y-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3"
          aria-live="polite"
        >
          {messages.length === 0 ? (
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
              Ask about outdoor walks, school runs, window timing, cooking smoke, or low-cost
              bedroom filtration for {cityName}.
            </p>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-lg px-3 py-2 text-xs leading-relaxed ${
                  msg.role === "user"
                    ? "ml-6 bg-[var(--accent-pine)] text-white"
                    : "mr-4 border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
                }`}
              >
                {msg.content}
              </div>
            ))
          )}
          {loading && (
            <p className="text-xs text-[var(--ink-muted)]">Checking your home profile &amp; AQI…</p>
          )}
          <div ref={endRef} />
        </div>

        {actionHints.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {actionHints.map((hint) => (
              <button
                key={hint}
                type="button"
                onClick={() => onSelectActionHint(hint)}
                className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-pine-tint)] px-2 py-1 text-[11px] font-medium text-[var(--accent-pine)] hover:bg-[var(--accent-pine)] hover:text-white transition-colors"
              >
                <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{hint}</span>
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-2">
          <label htmlFor="assistant-question" className="sr-only">
            Ask the Winter Smog Advisor
          </label>
          <textarea
            id="assistant-question"
            name="question"
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about walks, windows, cooking, or sleeping zones…"
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--accent-pine)] px-4 text-xs font-medium text-white hover:bg-[var(--accent-pine-hover)] disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{loading ? "Thinking…" : "Ask Advisor"}</span>
          </button>
        </form>
      </Card>
    </aside>
  );
}
