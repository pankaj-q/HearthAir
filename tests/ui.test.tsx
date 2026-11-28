// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CITY_PRESETS, buildPresetSnapshot } from "../shared/aqi";
import { calculateImpactSummary } from "../shared/impactCalculator";
import { getTailoredRoutines } from "../shared/routines";
import type { AssistantReply, FamilyProfile, FamilyStateResponse } from "../shared/types";
import App from "../src/App";

function createTestState(): {
  profile: FamilyProfile;
  air: ReturnType<typeof buildPresetSnapshot>;
  state: FamilyStateResponse;
} {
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

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/api/v1/family/state")) {
        return new Response(JSON.stringify(fixture.state), { status: 200 });
      }
      if (url.includes("/api/v1/air-quality")) {
        return new Response(JSON.stringify(fixture.air), { status: 200 });
      }
      if (url.includes("/api/v1/assistant/history")) {
        if (init?.method === "DELETE") {
          return new Response(JSON.stringify({ cleared: true }), { status: 200 });
        }
        return new Response(JSON.stringify({ messages: [] }), { status: 200 });
      }
      if (url.includes("/api/v1/assistant") && init?.method === "POST") {
        const reply: AssistantReply = {
          answer: "Keep bedrooms sealed and run filtration 60 minutes before bedtime.",
          actionHints: ["Set up 1-room clean-air sleep zone"],
          mode: "deterministic",
          message: {
            id: 101,
            role: "assistant",
            content: "Keep bedrooms sealed and run filtration 60 minutes before bedtime.",
            aqiContext: 196,
            createdAt: new Date().toISOString(),
          },
        };
        return new Response(JSON.stringify(reply), { status: 200 });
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

  it("renders without any axe-core WCAG accessibility violations across tabs", async () => {
    const { container } = render(<App />);
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    });

    const initialAxe = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(initialAxe.violations).toEqual([]);

    fireEvent.click(screen.getByRole("tab", { name: /indoor air hacks/i }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /indoor air hacks lab/i })).toBeInTheDocument();
    });

    const hacksAxe = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(hacksAxe.violations).toEqual([]);

    fireEvent.click(screen.getByRole("tab", { name: /impact insights/i }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /clear impact insights/i })).toBeInTheDocument();
    });

    const impactAxe = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(impactAxe.violations).toEqual([]);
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

    fireEvent.keyDown(hacksTab, { key: "Home" });
    await waitFor(() => {
      expect(routinesTab).toHaveAttribute("aria-selected", "true");
    });
  });

  it("inspects hourly smog curve, filters indoor hacks, and interacts with advisor", async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    });

    // Inspect 14:00 bar on the 24h curve
    const bar14 = screen.getByRole("button", { name: /^14:00:/i });
    fireEvent.click(bar14);
    expect(bar14).toHaveAttribute("aria-pressed", "true");

    // Combobox city dropdown opens all benchmark presets on focus
    const cityInput = screen.getByRole("combobox");
    fireEvent.focus(cityInput);
    expect(screen.getByRole("listbox", { name: /city options/i })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /milan/i })).toBeInTheDocument();

    // Ask advisor via quick prompt, navigate via action hint, then clear conversation
    fireEvent.click(
      screen.getByRole("button", { name: /bedroom setup without a hepa purifier\?/i })
    );
    await waitFor(() => {
      expect(
        screen.getByText(/keep bedrooms sealed and run filtration 60 minutes before bedtime\./i)
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /set up 1-room clean-air sleep zone/i }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /indoor air hacks lab/i })).toBeInTheDocument();
    });

    // Filter hacks by Zero-Cost + Kitchen
    fireEvent.click(screen.getByRole("button", { name: "Zero-Cost" }));
    fireEvent.click(screen.getByRole("button", { name: "Kitchen" }));
    expect(screen.getByText(/back-burner \+ range hood capture/i)).toBeInTheDocument();
    expect(screen.queryByText(/diy corsi-rosenthal box filter/i)).not.toBeInTheDocument();

    // Clear advisor conversation
    fireEvent.click(screen.getByRole("button", { name: /clear conversation/i }));
    await waitFor(() => {
      expect(screen.getByText(/advisor conversation cleared\./i)).toBeInTheDocument();
    });
  });
});
