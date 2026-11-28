import { Hono } from "hono";
import { calculateImpactSummary } from "../../shared/impactCalculator.js";
import { getTailoredRoutines } from "../../shared/routines.js";
import type { FamilyProfile, FamilyStateResponse } from "../../shared/types.js";
import type { HouseholdRepository, PlannerRepository } from "../db/repositories.js";
import { resolveHouseholdId } from "../http/context.js";
import {
  VALID_HACK_IDS,
  VALID_ROUTINE_IDS,
  validateProfilePatch,
} from "../http/validation.js";
import type { AirQualityService } from "../services/airQualityApi.js";

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function getDateDaysAgo(days: number): string {
  const dt = new Date(Date.now() - days * 86_400_000);
  return dt.toISOString().slice(0, 10);
}

export function createFamilyRoutes(
  householdRepo: HouseholdRepository,
  plannerRepo: PlannerRepository,
  airService: AirQualityService
): Hono {
  const router = new Hono();

  async function buildState(profile: FamilyProfile): Promise<FamilyStateResponse> {
    const today = getTodayIsoDate();
    const weekAgo = getDateDaysAgo(6);

    const completedRoutineIds = plannerRepo.getCompletedRoutineIds(profile.id, today);
    const activeHackIds = plannerRepo.getActiveHackIds(profile.id);
    const weeklyCompletions = plannerRepo.getWeeklyCompletionCount(profile.id, weekAgo);

    const { snapshot } = await airService.getAirQuality({
      city: profile.cityName,
      lat: profile.latitude,
      lon: profile.longitude,
      name: profile.cityName,
    });

    const routines = getTailoredRoutines(profile, snapshot, completedRoutineIds);
    const impact = calculateImpactSummary(
      profile,
      snapshot,
      completedRoutineIds,
      activeHackIds,
      weeklyCompletions
    );

    return {
      profile,
      completedRoutineIds,
      activeHackIds,
      weeklyCompletions,
      routines,
      impact,
    };
  }

  router.get("/state", async (c) => {
    const householdId = resolveHouseholdId(c.req.header("x-household-id"));
    const profile = householdRepo.getOrCreateDefault(householdId);
    const state = await buildState(profile);
    return c.json(state, 200);
  });

  router.put("/profile", async (c) => {
    const householdId = resolveHouseholdId(c.req.header("x-household-id"));
    const current = householdRepo.getOrCreateDefault(householdId);
    const rawBody = await c.req.json().catch(() => null);
    const parsed = validateProfilePatch(rawBody, current);

    if (!parsed.ok) {
      return c.json({ error: parsed.error }, 400);
    }

    const saved = householdRepo.upsert(parsed.value);
    const state = await buildState(saved);
    return c.json(state, 200);
  });

  router.post("/routines/:routineId/toggle", async (c) => {
    const routineId = c.req.param("routineId");
    if (!VALID_ROUTINE_IDS.has(routineId)) {
      return c.json({ error: "Unknown routine ID" }, 404);
    }

    const householdId = resolveHouseholdId(c.req.header("x-household-id"));
    const profile = householdRepo.getOrCreateDefault(householdId);
    plannerRepo.toggleRoutineLog(householdId, routineId, getTodayIsoDate());

    const state = await buildState(profile);
    return c.json(state, 200);
  });

  router.post("/hacks/:hackId/toggle", async (c) => {
    const hackId = c.req.param("hackId");
    if (!VALID_HACK_IDS.has(hackId)) {
      return c.json({ error: "Unknown indoor hack ID" }, 404);
    }

    const householdId = resolveHouseholdId(c.req.header("x-household-id"));
    const profile = householdRepo.getOrCreateDefault(householdId);
    plannerRepo.toggleHackAdoption(householdId, hackId);

    const state = await buildState(profile);
    return c.json(state, 200);
  });

  return router;
}
