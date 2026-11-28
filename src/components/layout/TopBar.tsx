import { useEffect, useRef, useState, type FormEvent } from "react";
import { Wind, MapPin, SlidersHorizontal, Activity, Search } from "lucide-react";
import { CITY_PRESETS } from "@shared/aqi";
import type { CityPreset, FamilyProfile, HealthReadinessResponse } from "@shared/types";
import { hearthApi } from "@/api/client";

interface TopBarProps {
  profile: FamilyProfile | null;
  health: HealthReadinessResponse | null;
  onSelectCity: (city: CityPreset) => void;
  onOpenFamilyDialog: () => void;
  onOpenSystemDialog: () => void;
}

export function TopBar({
  profile,
  health,
  onSelectCity,
  onOpenFamilyDialog,
  onOpenSystemDialog,
}: TopBarProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CityPreset[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const searchBoxRef = useRef<HTMLElement>(null);

  useEffect(() => {
    function handleOutsideClick(event: PointerEvent) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("pointerdown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(CITY_PRESETS);
      setDropdownOpen(true);
      return;
    }
    setSearching(true);
    try {
      const data = await hearthApi.searchCities(trimmed);
      setResults(data.cities);
      setDropdownOpen(true);
    } finally {
      setSearching(false);
    }
  }

  const displayedCities = query.trim() ? results : CITY_PRESETS;

  return (
    <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center justify-between gap-4">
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

          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={onOpenFamilyDialog}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Household</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <search ref={searchBoxRef} className="relative">
            <form onSubmit={handleSearch} className="flex items-center gap-1.5">
              <label htmlFor="city-search-input" className="sr-only">
                Search or pick a city
              </label>
              <div className="relative">
                <MapPin
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="city-search-input"
                  type="search"
                  name="city"
                  role="combobox"
                  aria-expanded={dropdownOpen && displayedCities.length > 0}
                  aria-controls="city-options-listbox"
                  aria-autocomplete="list"
                  value={query}
                  onFocus={() => setDropdownOpen(true)}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    if (!e.target.value.trim()) setResults(CITY_PRESETS);
                  }}
                  placeholder={profile ? `City: ${profile.cityName}` : "Search city…"}
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="h-9 w-48 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-8 pr-3 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] sm:w-56"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{searching ? "…" : "Go"}</span>
              </button>
            </form>

            {dropdownOpen && displayedCities.length > 0 && (
              <div
                className="absolute left-0 right-0 top-11 z-20 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 shadow-sm"
              >
                {!query.trim() && (
                  <p className="px-3 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                    Winter Benchmark Cities
                  </p>
                )}
                <ul
                  id="city-options-listbox"
                  role="listbox"
                  aria-label="City options"
                  className="max-h-60 overflow-y-auto"
                >
                  {displayedCities.map((city) => {
                    const isCurrent = profile?.citySlug === city.slug;
                    return (
                      <li key={`${city.slug}-${city.latitude}`} role="none">
                        <button
                          type="button"
                          role="option"
                          aria-selected={isCurrent}
                          onClick={() => {
                            onSelectCity(city);
                            setDropdownOpen(false);
                            setResults([]);
                            setQuery("");
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs hover:bg-[var(--bg-subtle)] ${
                            isCurrent ? "bg-[var(--accent-pine-tint)]/60 font-semibold" : ""
                          }`}
                        >
                          <span className="text-[var(--ink-primary)]">{city.name}</span>
                          <span className="text-[var(--ink-muted)]">{city.country}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </search>

          <div className="flex items-center gap-1">
            {CITY_PRESETS.slice(0, 3).map((preset) => {
              const active = profile?.citySlug === preset.slug;
              return (
                <button
                  key={preset.slug}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectCity(preset)}
                  className={`h-8 rounded-md px-2.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[var(--accent-pine)] text-white"
                      : "border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  {preset.name}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenFamilyDialog}
            className="hidden h-9 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)] lg:inline-flex"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent-pine)]" aria-hidden="true" />
            <span>Household Setup</span>
          </button>

          <button
            type="button"
            onClick={onOpenSystemDialog}
            title="View caching, rate limits, and database health"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--border-strong)]"
          >
            <Activity
              className={`h-3.5 w-3.5 ${
                health?.status === "ready" ? "text-[var(--status-good)]" : "text-[var(--ink-muted)]"
              }`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">System</span>
          </button>
        </div>
      </div>
    </header>
  );
}
