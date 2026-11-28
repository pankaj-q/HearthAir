import { describe, expect, it } from "vitest";
import {
  CITY_PRESETS,
  buildPresetSnapshot,
  classifyAqiSeverity,
  computeVentilationWindow,
  findCityPreset,
  slugifyCity,
} from "../shared/aqi.js";
import { generateDeterministicAssistantReply } from "../shared/assistantEngine.js";
import { INDOOR_HACKS, filterIndoorHacks } from "../shared/indoorHacks.js";
import { calculateImpactSummary } from "../shared/impactCalculator.js";
import { getTailoredRoutines } from "../shared/routines.js";
import { createDefaultHousehold } from "../server/db/repositories.js";

describe("Winter Smog Domain Engine", () => {
  it("classifies AQI severity accurately", () => {
    expect(classifyAqiSeverity(8, 35)).toBe("good");
    expect(classifyAqiSeverity(20, 72)).toBe("moderate");
    expect(classifyAqiSeverity(42, 118)).toBe("sensitive");
    expect(classifyAqiSeverity(120, 185)).toBe("unhealthy");
  });

  it("identifies cleanest afternoon ventilation window from diurnal curve", () => {
    const london = buildPresetSnapshot(CITY_PRESETS.find((c) => c.slug === "london")!);
    const vent = computeVentilationWindow(london.hourly);

    expect(vent.shouldKeepClosedAllDay).toBe(false);
    expect(vent.bestStartHour).toBeGreaterThanOrEqual(12);
    expect(vent.bestStartHour).toBeLessThanOrEqual(16);
  });

  it("prioritizes wood heating routine when household burns wood/pellets", () => {
    const profile = { ...createDefaultHousehold("hh-test"), heatingSource: "wood_or_pellet" as const };
    const air = buildPresetSnapshot(CITY_PRESETS[2]);
    const routines = getTailoredRoutines(profile, air, []);

    const woodRoutine = routines.find((r) => r.id === "skip-wood-fire-inversion");
    expect(woodRoutine?.recommended).toBe(true);
  });

  it("filters indoor hacks by cost tier and room focus", () => {
    const freeKitchen = filterIndoorHacks(INDOOR_HACKS, {
      costTier: "zero_cost",
      room: "kitchen",
    });
    expect(freeKitchen.length).toBe(1);
    expect(freeKitchen[0].id).toBe("kitchen-capture-zone");
  });

  it("computes bounded indoor exposure reductions and weekly emissions avoided", () => {
    const profile = { ...createDefaultHousehold("hh-test"), hasHepaPurifier: true };
    const air = buildPresetSnapshot(CITY_PRESETS[0]); // Delhi baseline 142
    const impact = calculateImpactSummary(
      profile,
      air,
      ["skip-wood-fire-inversion", "lidded-backburner-cooking"],
      ["corsi-rosenthal-box", "bedroom-sanctuary-zone"],
      5
    );

    expect(impact.estimatedIndoorReductionPct).toBeGreaterThan(45);
    expect(impact.estimatedIndoorReductionPct).toBeLessThanOrEqual(78);
    expect(impact.estimatedIndoorPm25).toBeLessThan(impact.outdoorPm25);
    expect(impact.weeklyCo2AvoidedKg).toBe(11.3);
    expect(impact.readinessScore).toBeGreaterThan(50);
  });

  it("answers ventilation, outdoor, cooking, bedroom, heating, and general queries", () => {
    const profile = {
      ...createDefaultHousehold("hh-test"),
      heatingSource: "wood_or_pellet" as const,
    };
    const air = buildPresetSnapshot(CITY_PRESETS[0]);
    const ctx = {
      profile,
      air,
      activeHackIds: [],
      completedRoutineIds: [],
    };

    const cookReply = generateDeterministicAssistantReply("How do I cut cooking smoke?", ctx);
    expect(cookReply.answer.toLowerCase()).toContain("back burners");
    expect(cookReply.actionHints.length).toBeGreaterThan(0);

    const windowReply = generateDeterministicAssistantReply("Should I open windows?", ctx);
    expect(windowReply.answer).toContain("Delhi");

    const walkReply = generateDeterministicAssistantReply("Safe for a kids walk?", ctx);
    expect(walkReply.answer.toLowerCase()).toContain("mask");

    const bedroomReply = generateDeterministicAssistantReply("Best bedroom purifier setup?", ctx);
    expect(bedroomReply.answer.toLowerCase()).toContain("corsi-rosenthal");

    const heatReply = generateDeterministicAssistantReply("Should we light the wood fireplace?", ctx);
    expect(heatReply.answer.toLowerCase()).toContain("wood/pellet");

    const summaryReply = generateDeterministicAssistantReply("What is our status today?", ctx);
    expect(summaryReply.answer).toContain("Current briefing for Delhi");
  });

  it("caps maximum indoor PM2.5 reduction at 78% even with all protections active", () => {
    const profile = { ...createDefaultHousehold("hh-max"), hasHepaPurifier: true };
    const air = buildPresetSnapshot(CITY_PRESETS[0]);
    const allHackIds = INDOOR_HACKS.map((h) => h.id);
    const impact = calculateImpactSummary(profile, air, [], allHackIds, 10);

    expect(impact.estimatedIndoorReductionPct).toBeLessThanOrEqual(78);
    expect(impact.estimatedIndoorPm25).toBeGreaterThanOrEqual(3);
  });

  it("handles severe smog ventilation windows, empty curves, and city slug helpers", () => {
    const delhi = buildPresetSnapshot(CITY_PRESETS[0]);
    const delhiVent = computeVentilationWindow(delhi.hourly);
    expect(delhiVent.shouldKeepClosedAllDay).toBe(true);

    const emptyVent = computeVentilationWindow([]);
    expect(emptyVent.bestWindowLabel).toBe("13:00–15:00");

    expect(slugifyCity("  Salt Lake City! ")).toBe("salt-lake-city");
    expect(findCityPreset("Salt Lake City")?.slug).toBe("salt-lake-city");
    expect(findCityPreset("Unknown Town")).toBeUndefined();
  });

  it("returns 0% exposure reduction when no protections or routines are active", () => {
    const profile = createDefaultHousehold("hh-zero");
    const air = buildPresetSnapshot(CITY_PRESETS[5]); // London
    const impact = calculateImpactSummary(profile, air, [], [], 0);

    expect(impact.estimatedIndoorReductionPct).toBe(0);
    expect(impact.weeklyCo2AvoidedKg).toBe(0);
    expect(impact.readinessScore).toBe(0);
    expect(impact.breakdown).toEqual([]);
  });
});
