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
  };
}
