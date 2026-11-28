import type { DatabaseSync } from "node:sqlite";
import type { CommuteMode, FamilyProfile, HeatingSource } from "../../shared/types.js";
import { createDefaultHousehold, type HouseholdRepository } from "./types.js";

interface HouseholdRow {
  id: string;
  city_slug: string;
  city_name: string;
  latitude: number;
  longitude: number;
  kids_count: number;
  has_asthma_or_elderly: number;
  heating_source: string;
  commute_mode: string;
  has_hepa_purifier: number;
  updated_at: string;
}

function mapHouseholdRow(row: HouseholdRow): FamilyProfile {
  return {
    id: row.id,
    citySlug: row.city_slug,
    cityName: row.city_name,
    latitude: row.latitude,
    longitude: row.longitude,
    kidsCount: row.kids_count,
    hasAsthmaOrElderly: row.has_asthma_or_elderly === 1,
    heatingSource: row.heating_source as HeatingSource,
    commuteMode: row.commute_mode as CommuteMode,
    hasHepaPurifier: row.has_hepa_purifier === 1,
    updatedAt: row.updated_at,
  };
}

/**
 * SQLite persistence adapter for household profiles.
 */
export class SqliteHouseholdRepository implements HouseholdRepository {
  constructor(private readonly db: DatabaseSync) {}

  getById(id: string): FamilyProfile | null {
    const row = this.db
      .prepare("SELECT * FROM households WHERE id = ?")
      .get(id) as HouseholdRow | undefined;
    return row ? mapHouseholdRow(row) : null;
  }

  getOrCreateDefault(id: string): FamilyProfile {
    const existing = this.getById(id);
    return existing ?? this.upsert(createDefaultHousehold(id));
  }

  upsert(profile: FamilyProfile): FamilyProfile {
    const updatedAt = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO households (
          id, city_slug, city_name, latitude, longitude,
          kids_count, has_asthma_or_elderly, heating_source,
          commute_mode, has_hepa_purifier, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          city_slug = excluded.city_slug,
          city_name = excluded.city_name,
          latitude = excluded.latitude,
          longitude = excluded.longitude,
          kids_count = excluded.kids_count,
          has_asthma_or_elderly = excluded.has_asthma_or_elderly,
          heating_source = excluded.heating_source,
          commute_mode = excluded.commute_mode,
          has_hepa_purifier = excluded.has_hepa_purifier,
          updated_at = excluded.updated_at`
      )
      .run(
        profile.id,
        profile.citySlug,
        profile.cityName,
        profile.latitude,
        profile.longitude,
        profile.kidsCount,
        profile.hasAsthmaOrElderly ? 1 : 0,
        profile.heatingSource,
        profile.commuteMode,
        profile.hasHepaPurifier ? 1 : 0,
        updatedAt
      );

    return { ...profile, updatedAt };
  }
}
