import { INDOOR_HACKS } from "./indoorHacks.js";
import { LOW_EMISSION_ROUTINES } from "./routines.js";
import type {
  AirSnapshot,
  FamilyProfile,
  ImpactBreakdownItem,
  ImpactSummary,
} from "./types.js";

/**
 * Computes transparent, physically bounded indoor exposure reduction and
 * weekly emission avoidance using independent diminishing-returns attenuation:
 *   retainedFraction = product(1 - r_i)
 */
export function calculateImpactSummary(
  profile: FamilyProfile,
  air: AirSnapshot,
  completedRoutineIds: string[],
  activeHackIds: string[],
  weeklyCompletions: number
): ImpactSummary {
  const completedSet = new Set(completedRoutineIds);
  const activeHackSet = new Set(activeHackIds);
  const breakdown: ImpactBreakdownItem[] = [];

  let retainedExposure = 1;

  if (profile.hasHepaPurifier) {
    retainedExposure *= 1 - 0.42;
    breakdown.push({
      label: "HEPA purifier in home",
      category: "filtration",
      contributionText: "-42% indoor particulate load",
    });
  }

  for (const hack of INDOOR_HACKS) {
    if (activeHackSet.has(hack.id)) {
      const factor = Math.min(0.55, hack.estimatedReductionPct / 100);
      retainedExposure *= 1 - factor;
      breakdown.push({
        label: hack.title,
        category: hack.room === "commute" ? "emission_swap" : "filtration",
        contributionText: `-${hack.estimatedReductionPct}% room/zone exposure`,
      });
    }
  }

  let weeklyCo2AvoidedKg = 0;
  let weeklyPmAvoidedGrams = 0;

  for (const routine of LOW_EMISSION_ROUTINES) {
    if (completedSet.has(routine.id)) {
      weeklyCo2AvoidedKg += routine.co2SavedKgPerWeek;
      weeklyPmAvoidedGrams += routine.pmAvoidedGramsPerWeek;

      if (routine.exposureReductionPct > 0) {
        retainedExposure *= 1 - routine.exposureReductionPct / 200;
      }

      if (routine.co2SavedKgPerWeek > 0 || routine.pmAvoidedGramsPerWeek > 0) {
        breakdown.push({
          label: routine.title,
          category: "emission_swap",
          contributionText: `${routine.co2SavedKgPerWeek.toFixed(1)} kg CO₂e · ${routine.pmAvoidedGramsPerWeek.toFixed(1)} g PM avoided/wk`,
        });
      }
    }
  }

  // Cap total realistic indoor exposure drop at 78% (buildings still exchange some air)
  const rawReductionPct = Math.round((1 - retainedExposure) * 100);
  const estimatedIndoorReductionPct = Math.min(78, Math.max(0, rawReductionPct));
  const estimatedIndoorPm25 = Math.max(
    3,
    Math.round(air.pm25 * (1 - estimatedIndoorReductionPct / 100) * 10) / 10
  );

  // Readiness score (0-100): combines indoor protections + daily routine consistency
  const hackScore = Math.min(45, activeHackSet.size * 12 + (profile.hasHepaPurifier ? 18 : 0));
  const routineScore = Math.min(40, completedSet.size * 8);
  const streakScore = Math.min(15, weeklyCompletions * 2);
  const readinessScore = Math.min(100, hackScore + routineScore + streakScore);

  return {
    outdoorPm25: Math.round(air.pm25 * 10) / 10,
    estimatedIndoorPm25,
    estimatedIndoorReductionPct,
    weeklyCo2AvoidedKg: Math.round(weeklyCo2AvoidedKg * 10) / 10,
    weeklyPmAvoidedGrams: Math.round(weeklyPmAvoidedGrams * 10) / 10,
    readinessScore,
    breakdown,
  };
}
