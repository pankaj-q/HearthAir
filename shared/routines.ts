import type { AirSnapshot, FamilyProfile, RoutineItem, TailoredRoutine } from "./types.js";

export const LOW_EMISSION_ROUTINES: RoutineItem[] = [
  {
    id: "trip-chain-school-errands",
    title: "Combine school drop-off & errands into one warm-engine loop",
    description:
      "Cold-start vehicle trips emit up to 3x more fine particulates and NO₂ in the first 5 minutes.",
    timeOfDay: "morning",
    category: "commute",
    effort: "habit",
    whyItMatters: "Cuts cold-start tailpipe emissions and saves fuel on chilly mornings.",
    co2SavedKgPerWeek: 4.8,
    pmAvoidedGramsPerWeek: 1.9,
    exposureReductionPct: 5,
  },
  {
    id: "car-recirculate-traffic",
    title: "Switch car cabin vents to Recirculate on arterial roads",
    description:
      "Prevents bumper-to-bumper diesel exhaust from concentrating inside the cabin where kids sit.",
    timeOfDay: "morning",
    category: "commute",
    effort: "quick",
    whyItMatters: "Lowers in-cabin PM2.5 exposure by 50–70% during peak traffic.",
    co2SavedKgPerWeek: 0,
    pmAvoidedGramsPerWeek: 0,
    exposureReductionPct: 14,
  },
  {
    id: "skip-idling-pickup",
    title: "Turn off the engine while waiting at school pickup",
    description:
      "Waiting 10 minutes idling creates a localized exhaust plume right at child breathing height.",
    timeOfDay: "midday",
    category: "commute",
    effort: "quick",
    whyItMatters: "Immediately eliminates tailpipe PM2.5 around school gates.",
    co2SavedKgPerWeek: 2.1,
    pmAvoidedGramsPerWeek: 1.2,
    exposureReductionPct: 4,
  },
  {
    id: "midday-brief-air-flush",
    title: "Sync brief 10-min cross-ventilation to the cleanest afternoon slot",
    description:
      "Flush indoor CO₂ when sunlight weakens the inversion rather than opening windows at dawn or dusk.",
    timeOfDay: "midday",
    category: "exposure",
    effort: "quick",
    whyItMatters: "Avoids pulling peak morning/evening smog indoors while keeping rooms fresh.",
    co2SavedKgPerWeek: 0.4,
    pmAvoidedGramsPerWeek: 0,
    exposureReductionPct: 12,
  },
  {
    id: "lidded-backburner-cooking",
    title: "Cook with lids on back burners + exhaust hood on medium",
    description:
      "Gas frying and uncovered simmering can spike kitchen PM2.5 above outdoor smog levels within minutes.",
    timeOfDay: "evening",
    category: "cooking",
    effort: "habit",
    whyItMatters: "Captures ultrafine cooking aerosols and cuts cooking energy by ~25%.",
    co2SavedKgPerWeek: 1.8,
    pmAvoidedGramsPerWeek: 2.6,
    exposureReductionPct: 18,
  },
  {
    id: "electric-kettle-microwave-swap",
    title: "Use electric kettle, induction, or pressure cooker for dinner prep",
    description:
      "Shifts boiling and reheating away from open gas flames, cutting indoor NO₂ and thermal waste.",
    timeOfDay: "evening",
    category: "cooking",
    effort: "swap",
    whyItMatters: "Eliminates indoor NO₂ spikes linked to childhood asthma flare-ups.",
    co2SavedKgPerWeek: 2.4,
    pmAvoidedGramsPerWeek: 1.5,
    exposureReductionPct: 10,
  },
  {
    id: "skip-wood-fire-inversion",
    title: "Pause wood fireplace or outdoor firepit during inversion days",
    description:
      "A single evening wood fire releases as much PM2.5 as dozens of commuter cars along a street.",
    timeOfDay: "evening",
    category: "heating",
    effort: "swap",
    whyItMatters: "Prevents neighborhood smoke trapping and back-drafting into bedrooms.",
    co2SavedKgPerWeek: 9.5,
    pmAvoidedGramsPerWeek: 18.0,
    exposureReductionPct: 22,
  },
  {
    id: "bedroom-preclean-before-sleep",
    title: "Run bedroom air filtration 60 minutes before kids' bedtime",
    description:
      "Creates an overnight low-PM2.5 recovery zone for 8–9 hours of uninterrupted sleep.",
    timeOfDay: "evening",
    category: "exposure",
    effort: "quick",
    whyItMatters: "Sleeping hours represent ~35% of daily lung exposure; cleaning them pays off most.",
    co2SavedKgPerWeek: 0,
    pmAvoidedGramsPerWeek: 0,
    exposureReductionPct: 20,
  },
];

/**
 * Tailors routines to the household's heating, commute, sensitivity, and live smog severity.
 */
export function getTailoredRoutines(
  profile: FamilyProfile,
  air: AirSnapshot,
  completedIds: string[]
): TailoredRoutine[] {
  const completedSet = new Set(completedIds);

  return LOW_EMISSION_ROUTINES.map((routine) => {
    let recommended = false;
    let relevanceReason = "Baseline clean-air habit for winter smog weeks.";

    if (routine.id === "skip-wood-fire-inversion" && profile.heatingSource === "wood_or_pellet") {
      recommended = true;
      relevanceReason = "High impact: your household uses wood/pellet heating.";
    } else if (
      (routine.id === "car-recirculate-traffic" ||
        routine.id === "trip-chain-school-errands" ||
        routine.id === "skip-idling-pickup") &&
      profile.commuteMode === "car_mixed"
    ) {
      recommended = true;
      relevanceReason = "Matched to your car commute & family errands.";
    } else if (
      (routine.id === "lidded-backburner-cooking" ||
        routine.id === "electric-kettle-microwave-swap") &&
      (profile.hasAsthmaOrElderly || profile.kidsCount > 0)
    ) {
      recommended = true;
      relevanceReason = "Protects kids/sensitive lungs from indoor NO₂ and cooking PM2.5.";
    } else if (
      routine.id === "bedroom-preclean-before-sleep" &&
      (air.severity === "sensitive" || air.severity === "unhealthy" || profile.kidsCount > 0)
    ) {
      recommended = true;
      relevanceReason = `Prioritized today because outdoor PM2.5 is ${Math.round(air.pm25)} µg/m³.`;
    } else if (routine.id === "midday-brief-air-flush" && air.severity !== "unhealthy") {
      recommended = true;
      relevanceReason = "Best way to avoid stale indoor air without letting peak smog inside.";
    }

    return {
      ...routine,
      recommended,
      relevanceReason,
      completed: completedSet.has(routine.id),
    };
  }).sort((a, b) => Number(b.recommended) - Number(a.recommended));
}
