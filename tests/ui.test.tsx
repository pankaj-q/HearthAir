// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CITY_PRESETS, buildPresetSnapshot } from "../shared/aqi";
import { calculateImpactSummary } from "../shared/impactCalculator";
import { getTailoredRoutines } from "../shared/routines";
import type { FamilyProfile, FamilyStateResponse } from "../shared/types";
import App from "../src/App";

function createTestState(): { profile: FamilyProfile; air: ReturnType<typeof buildPresetSnapshot>; state: FamilyStateResponse } {
  const air = buildPresetSnapshot(CITY_PRESETS[0]);
  const profile: FamilyProfile = {
    id: "hh-ui-test",
    citySlug: "delhi",
    cityName: "Delhi",
    latitude: 28.6139,
    longitude: 77.209,
    kidsCount: 1,
    hasAsthmaOrElderly: false,
    heatingSource: "electric",
    commuteMode: "car_mixed",
    hasHepaPurifier: false,
    updatedAt: new Date().toISOString(),
  };

  const routines = getTailoredRoutines(profile, air, ["trip-chain-school-errands"]);
  const impact = calculateImpactSummary(profile, air, ["trip-chain-school-errands"], [], 2);

  return {
    profile,
    air,
    state: {
      profile,
      completedRoutineIds: ["trip-chain-school-errands"],
      activeHackIds: [],
      weeklyCompletions: 2,
      routines,
      impact,
    },
  };
}

describe("HearthAir UI & WCAG Accessibility", () => {
  beforeEach(() => {
    const fixture = createTestState();

    // JSDOM does not implement scrollIntoView or matchMedia natively
    Element.prototype.scrollIntoView = vi.fn();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/api/v1/family/state")) {
        return new Response(JSON.stringify(fixture.state), { status: 200 });
      }
      if (url.includes("/api/v1/air-quality")) {
        return new Response(JSON.stringify(fixture.air), { status: 200 });
      }
      if (url.includes("/api/v1/assistant/history")) {
        return new Response(JSON.stringify({ messages: [] }), { status: 200 });
      }
      if (url.includes("/api/v1/health/ready")) {
        return new Response(
          JSON.stringify({
            status: "ready",
            version: "0.2.0",
            timestamp: new Date().toISOString(),
            uptimeSeconds: 5,
            dependencies: {
              database: { ok: true, journalMode: "wal" },
              cache: { entries: 1, hits: 1, staleHits: 0, misses: 0, coalescedRequests: 0 },
              circuits: [],
            },
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ error: "Not mocked" }), { status: 404 });
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders without any axe-core WCAG accessibility violations", async () => {
    const { container } = render(<App />);
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    });

    // Skip color-contrast in JSDOM (no computed CSS layout engine), check all structural/ARIA rules
    const results = await axe.run(container, {
      rules: {
        "color-contrast": { enabled: false },
      },
    });
    expect(results.violations).toEqual([]);
  });

  it("supports skip link, WAI-ARIA tab keyboard navigation, and accessible progress bar", async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByRole("tablist")).toBeInTheDocument();
    });

    expect(screen.getByRole("link", { name: /skip to main content/i })).toHaveAttribute(
      "href",
      "#main-content"
    );

    const progress = screen.getByRole("progressbar", { name: /daily routine completion progress/i });
    expect(progress).toHaveAttribute("aria-valuenow", "1");
    expect(progress).toHaveAttribute("aria-valuemin", "0");

    const routinesTab = screen.getByRole("tab", { name: /low-emission routines/i });
    const hacksTab = screen.getByRole("tab", { name: /indoor air hacks/i });
    expect(routinesTab).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(routinesTab, { key: "ArrowRight" });
    await waitFor(() => {
      expect(hacksTab).toHaveAttribute("aria-selected", "true");
      expect(screen.getByRole("heading", { name: /indoor air hacks lab/i })).toBeInTheDocument();
    });
  });
});
