import { Hono } from "hono";
import { INDOOR_HACKS } from "../../shared/indoorHacks.js";
import { calculateImpactSummary } from "../../shared/impactCalculator.js";
import { LOW_EMISSION_ROUTINES, getTailoredRoutines } from "../../shared/routines.js";
import type { CommuteMode, FamilyProfile, FamilyStateResponse, HeatingSource } from "../../shared/types.js";
import type { HouseholdRepository, PlannerRepository } from "../db/repositories.js";
import type { AirQualityService } from "../services/airQualityApi.js";

const VALID_HEATING = new Set<HeatingSource>(["electric", "gas", "wood_or_pellet", "district"]);
const VALID_COMMUTE = new Set<CommuteMode>([
  "walk_transit",
  "car_mixed",
  "ev_or_carpool",
  "work_from_home",
]);
const VALID_ROUTINE_IDS = new Set(LOW_EMISSION_ROUTINES.map((r) => r.id));
const VALID_HACK_IDS = new Set(INDOOR_HACKS.map((h) => h.id));

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function getDateDaysAgo(days: number): string {
  const dt = new Date(Date.now() - days * 86_400_000);
  return dt.toISOString().slice(0, 10);
}

export function resolveHouseholdId(headerValue: string | undefined): string {
  const cleaned = headerValue?.trim().replace(/[^a-zA-Z0-9_-]/g, "");
  return cleaned && cleaned.length >= 4 ? cleaned.slice(0, 64) : "default-household";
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
    const body = (await c.req.json().catch(() => null)) as Partial<FamilyProfile> | null;
    if (!body) {
      return c.json({ error: "Invalid JSON payload" }, 400);
    }

    if (
      body.latitude !== undefined &&
      (typeof body.latitude !== "number" ||
        !Number.isFinite(body.latitude) ||
        body.latitude < -90 ||
        body.latitude > 90)
    ) {
      return c.json({ error: "Invalid latitude (expected -90 to 90)" }, 400);
    }

    if (
      body.longitude !== undefined &&
      (typeof body.longitude !== "number" ||
        !Number.isFinite(body.longitude) ||
        body.longitude < -180 ||
        body.longitude > 180)
    ) {
      return c.json({ error: "Invalid longitude (expected -180 to 180)" }, 400);
    }

    const updated: FamilyProfile = {
      ...current,
      citySlug:
        typeof body.citySlug === "string" && body.citySlug.trim()
          ? body.citySlug.trim().slice(0, 64)
          : current.citySlug,
      cityName:
        typeof body.cityName === "string" && body.cityName.trim()
          ? body.cityName.trim().slice(0, 80)
          : current.cityName,
      latitude:
        typeof body.latitude === "number" && Number.isFinite(body.latitude)
          ? body.latitude
          : current.latitude,
      longitude:
        typeof body.longitude === "number" && Number.isFinite(body.longitude)
          ? body.longitude
          : current.longitude,
      kidsCount:
        typeof body.kidsCount === "number" && Number.isFinite(body.kidsCount)
          ? Math.max(0, Math.min(10, Math.round(body.kidsCount)))
          : current.kidsCount,
      hasAsthmaOrElderly:
        typeof body.hasAsthmaOrElderly === "boolean"
          ? body.hasAsthmaOrElderly
          : current.hasAsthmaOrElderly,
      heatingSource:
        body.heatingSource && VALID_HEATING.has(body.heatingSource)
          ? body.heatingSource
          : current.heatingSource,
      commuteMode:
        body.commuteMode && VALID_COMMUTE.has(body.commuteMode)
          ? body.commuteMode
          : current.commuteMode,
      hasHepaPurifier:
        typeof body.hasHepaPurifier === "boolean"
          ? body.hasHepaPurifier
          : current.hasHepaPurifier,
    };

    const saved = householdRepo.upsert(updated);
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
