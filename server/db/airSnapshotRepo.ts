import type { DatabaseSync } from "node:sqlite";
import { classifyAqiSeverity } from "../../shared/aqi.js";
import type { AirSnapshot, HourlyAirPoint } from "../../shared/types.js";
import type { AirSnapshotRepository } from "./types.js";

const RETENTION_DAYS = 7;
const PRUNE_EVERY_WRITES = 50;

interface AirSnapshotRow {
  city_slug: string;
  city_name: string;
  pm25: number;
  pm10: number;
  us_aqi: number;
  no2: number;
  hourly_json: string;
  source: AirSnapshot["source"];
  fetched_at: string;
}

function parseHourlyPoints(rawJson: string): HourlyAirPoint[] {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    return Array.isArray(parsed) ? (parsed as HourlyAirPoint[]) : [];
  } catch {
    return [];
  }
}

/**
 * SQLite persistence adapter for cached city air-quality snapshots with bounded retention.
 */
export class SqliteAirSnapshotRepository implements AirSnapshotRepository {
  private writesSincePrune = 0;

  constructor(private readonly db: DatabaseSync) {}

  save(snapshot: AirSnapshot): void {
    this.db
      .prepare(
        `INSERT INTO air_snapshots (
          city_slug, city_name, pm25, pm10, us_aqi, no2, hourly_json, source, fetched_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        snapshot.citySlug,
        snapshot.cityName,
        snapshot.pm25,
        snapshot.pm10,
        snapshot.usAqi,
        snapshot.no2,
        JSON.stringify(snapshot.hourly),
        snapshot.source,
        snapshot.fetchedAt
      );

    this.writesSincePrune += 1;
    if (this.writesSincePrune >= PRUNE_EVERY_WRITES) {
      this.writesSincePrune = 0;
      const cutoff = new Date(Date.now() - RETENTION_DAYS * 86_400_000).toISOString();
      this.db
        .prepare(
          "DELETE FROM air_snapshots WHERE id IN (SELECT id FROM air_snapshots WHERE fetched_at < ? LIMIT 500)"
        )
        .run(cutoff);
    }
  }

  getLatestByCity(citySlug: string): AirSnapshot | null {
    const row = this.db
      .prepare(
        `SELECT city_slug, city_name, pm25, pm10, us_aqi, no2, hourly_json, source, fetched_at
         FROM air_snapshots
         WHERE city_slug = ?
         ORDER BY fetched_at DESC
         LIMIT 1`
      )
      .get(citySlug) as AirSnapshotRow | undefined;

    if (!row) return null;

    return {
      citySlug: row.city_slug,
      cityName: row.city_name,
      pm25: row.pm25,
      pm10: row.pm10,
      usAqi: row.us_aqi,
      no2: row.no2,
      severity: classifyAqiSeverity(row.pm25, row.us_aqi),
      source: row.source,
      fetchedAt: row.fetched_at,
      hourly: parseHourlyPoints(row.hourly_json),
    };
  }
}
