interface FilterOption<T extends string> {
  id: T;
  label: string;
}

interface FilterPillGroupProps<T extends string> {
  label: string;
  options: Array<FilterOption<T>>;
  value: T;
  onChange: (value: T) => void;
  variant?: "pine" | "ink";
}

/**
 * Reusable accessible toggle pill group for list filtering.
 */
export function FilterPillGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  variant = "pine",
}: FilterPillGroupProps<T>) {
  const activeClass =
    variant === "ink"
      ? "bg-[var(--ink-primary)] text-white"
      : "bg-[var(--accent-pine)] text-white";

  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {options.map((option) => {
        const active = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.id)}
            className={`h-8 rounded-lg px-2.5 text-xs font-medium transition-colors ${
              active
                ? activeClass
                : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
