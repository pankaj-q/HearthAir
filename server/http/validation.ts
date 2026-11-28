import { INDOOR_HACKS } from "../../shared/indoorHacks.js";
import { LOW_EMISSION_ROUTINES } from "../../shared/routines.js";
import type { CommuteMode, FamilyProfile, HeatingSource } from "../../shared/types.js";
import { sanitizeUserText } from "./context.js";

const VALID_HEATING = new Set<HeatingSource>(["electric", "gas", "wood_or_pellet", "district"]);
const VALID_COMMUTE = new Set<CommuteMode>([
  "walk_transit",
  "car_mixed",
  "ev_or_carpool",
  "work_from_home",
]);

export const VALID_ROUTINE_IDS = new Set(LOW_EMISSION_ROUTINES.map((r) => r.id));
export const VALID_HACK_IDS = new Set(INDOOR_HACKS.map((h) => h.id));

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

/**
 * Validates and merges a partial household profile update without mutating unknown keys.
 */
export function validateProfilePatch(
  rawBody: unknown,
  current: FamilyProfile
): ValidationResult<FamilyProfile> {
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return { ok: false, error: "Invalid JSON payload" };
  }

  const body = rawBody as Partial<FamilyProfile>;

  if (
    body.latitude !== undefined &&
    (typeof body.latitude !== "number" ||
      !Number.isFinite(body.latitude) ||
      body.latitude < -90 ||
      body.latitude > 90)
  ) {
    return { ok: false, error: "Invalid latitude (expected -90 to 90)" };
  }

  if (
    body.longitude !== undefined &&
    (typeof body.longitude !== "number" ||
      !Number.isFinite(body.longitude) ||
      body.longitude < -180 ||
      body.longitude > 180)
  ) {
    return { ok: false, error: "Invalid longitude (expected -180 to 180)" };
  }

  const cleanSlug = sanitizeUserText(body.citySlug, 64);
  const cleanName = sanitizeUserText(body.cityName, 80);

  return {
    ok: true,
    value: {
      ...current,
      citySlug: cleanSlug || current.citySlug,
      cityName: cleanName || current.cityName,
      latitude: body.latitude ?? current.latitude,
      longitude: body.longitude ?? current.longitude,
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
    },
  };
}
