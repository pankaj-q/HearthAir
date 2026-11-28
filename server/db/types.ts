import type { AirSnapshot, FamilyProfile } from "../../shared/types.js";

export interface HouseholdRepository {
  getById(id: string): FamilyProfile | null;
  getOrCreateDefault(id: string): FamilyProfile;
  upsert(profile: FamilyProfile): FamilyProfile;
}

export interface AirSnapshotRepository {
  save(snapshot: AirSnapshot): void;
  getLatestByCity(citySlug: string): AirSnapshot | null;
}

export interface PlannerRepository {
  getCompletedRoutineIds(householdId: string, logDate: string): string[];
  toggleRoutineLog(householdId: string, routineId: string, logDate: string): boolean;
  getWeeklyCompletionCount(householdId: string, sinceDate: string): number;
  getActiveHackIds(householdId: string): string[];
  toggleHackAdoption(householdId: string, hackId: string): boolean;
}

export interface StoredAssistantMessage {
  id: number;
  householdId: string;
  role: "user" | "assistant";
  content: string;
  aqiContext: number | null;
  createdAt: string;
}

export interface AssistantRepository {
  listRecent(householdId: string, limit?: number): StoredAssistantMessage[];
  append(
    householdId: string,
    role: "user" | "assistant",
    content: string,
    aqiContext: number | null
  ): StoredAssistantMessage;
  clear(householdId: string): void;
}

/**
 * Builds the default household profile used for first-time visitors.
 */
export function createDefaultHousehold(id: string): FamilyProfile {
  return {
    id,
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
}
