export function Footer() {
  return (
    <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-[var(--ink-muted)] sm:px-6">
        <span>
          HearthAir · Practical air-quality guidance only — follow your clinician&apos;s advice for
          respiratory conditions.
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
  );
}
