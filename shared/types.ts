/**
 * Shared domain contracts and API DTOs used across server and client.
 */

export type HeatingSource = "electric" | "gas" | "wood_or_pellet" | "district";
export type CommuteMode = "walk_transit" | "car_mixed" | "ev_or_carpool" | "work_from_home";

export interface FamilyProfile {
  id: string;
  citySlug: string;
  cityName: string;
  latitude: number;
  longitude: number;
  kidsCount: number;
  hasAsthmaOrElderly: boolean;
  heatingSource: HeatingSource;
  commuteMode: CommuteMode;
  hasHepaPurifier: boolean;
  updatedAt: string;
}

export type AqiSeverity = "good" | "moderate" | "sensitive" | "unhealthy";

export interface HourlyAirPoint {
  hourLabel: string;
  hour24: number;
  pm25: number;
  usAqi: number;
}

export interface AirSnapshot {
  citySlug: string;
  cityName: string;
  pm25: number;
  pm10: number;
  usAqi: number;
  no2: number;
  severity: AqiSeverity;
  source: "open-meteo" | "cache" | "preset";
  fetchedAt: string;
  hourly: HourlyAirPoint[];
}

export interface CityPreset {
  slug: string;
  name: string;
  country: string;
  latitude: number;
  longitude: number;
  baselinePm25: number;
  baselineUsAqi: number;
  no2: number;
}

export interface VentilationWindow {
  bestStartHour: number;
  bestEndHour: number;
  bestWindowLabel: string;
  minPm25: number;
  shouldKeepClosedAllDay: boolean;
  summary: string;
}

export type RoutineTimeOfDay = "morning" | "midday" | "evening";
export type RoutineCategory = "commute" | "cooking" | "heating" | "exposure";
export type RoutineEffort = "quick" | "habit" | "swap";

export interface RoutineItem {
  id: string;
  title: string;
  description: string;
  timeOfDay: RoutineTimeOfDay;
  category: RoutineCategory;
  effort: RoutineEffort;
  whyItMatters: string;
  co2SavedKgPerWeek: number;
  pmAvoidedGramsPerWeek: number;
  exposureReductionPct: number;
}

export interface TailoredRoutine extends RoutineItem {
  recommended: boolean;
  relevanceReason: string;
  completed: boolean;
}

export type HackCostTier = "zero_cost" | "low_cost";
export type HackRoomFocus = "all" | "bedroom" | "kitchen" | "entryway" | "commute";

export interface IndoorHack {
  id: string;
  title: string;
  summary: string;
  costTier: HackCostTier;
  costLabel: string;
  room: HackRoomFocus;
  estimatedReductionPct: number;
  steps: string[];
  scienceNote: string;
}

export interface ImpactBreakdownItem {
  label: string;
  category: "filtration" | "ventilation" | "emission_swap";
  contributionText: string;
}

export interface ImpactSummary {
  outdoorPm25: number;
  estimatedIndoorPm25: number;
  estimatedIndoorReductionPct: number;
  weeklyCo2AvoidedKg: number;
  weeklyPmAvoidedGrams: number;
  readinessScore: number;
  breakdown: ImpactBreakdownItem[];
}

export interface FamilyStateResponse {
  profile: FamilyProfile;
  completedRoutineIds: string[];
  activeHackIds: string[];
  weeklyCompletions: number;
  routines: TailoredRoutine[];
  impact: ImpactSummary;
}

export interface AssistantHistoryItem {
  id: number;
  role: "user" | "assistant";
  content: string;
  aqiContext: number | null;
  createdAt: string;
}

export interface AssistantReply {
  answer: string;
  actionHints: string[];
  mode: "gemini" | "deterministic";
  message: AssistantHistoryItem;
}

export interface HealthReadinessResponse {
  status: "ready" | "degraded";
  version: string;
  timestamp: string;
  uptimeSeconds: number;
  dependencies: {
    database: {
      ok: boolean;
      journalMode: string;
    };
    cache: {
      entries: number;
      hits: number;
      staleHits: number;
      misses: number;
      coalescedRequests: number;
    };
    circuits: Array<{
      name: string;
      state: "CLOSED" | "OPEN" | "HALF_OPEN";
      consecutiveFailures: number;
    }>;
  };
}
