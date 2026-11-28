import type { DatabaseSync } from "node:sqlite";
import type {
  AirSnapshot,
  CommuteMode,
  FamilyProfile,
  HeatingSource,
  HourlyAirPoint,
} from "../../shared/types.js";
import { classifyAqiSeverity } from "../../shared/aqi.js";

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
    if (existing) return existing;
    return this.upsert(createDefaultHousehold(id));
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

    // Keep local SQLite snapshot history bounded to 7 days in small indexed batches
    this.writesSincePrune += 1;
    if (this.writesSincePrune >= 50) {
      this.writesSincePrune = 0;
      const cutoff = new Date(Date.now() - 7 * 86_400_000).toISOString();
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
      .get(citySlug) as
      | {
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
      | undefined;

    if (!row) return null;

    let hourly: HourlyAirPoint[] = [];
    try {
      hourly = JSON.parse(row.hourly_json) as HourlyAirPoint[];
    } catch {
      hourly = [];
    }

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
      hourly,
    };
  }
}

export class SqlitePlannerRepository implements PlannerRepository {
  constructor(private readonly db: DatabaseSync) {}

  getCompletedRoutineIds(householdId: string, logDate: string): string[] {
    const rows = this.db
      .prepare(
        `SELECT routine_id FROM routine_logs
         WHERE household_id = ? AND log_date = ? AND completed = 1`
      )
      .all(householdId, logDate) as Array<{ routine_id: string }>;

    return rows.map((r) => r.routine_id);
  }

  toggleRoutineLog(householdId: string, routineId: string, logDate: string): boolean {
    const existing = this.db
      .prepare(
        `SELECT completed FROM routine_logs
         WHERE household_id = ? AND routine_id = ? AND log_date = ?`
      )
      .get(householdId, routineId, logDate) as { completed: number } | undefined;

    const nextState = existing?.completed === 1 ? 0 : 1;
    const now = new Date().toISOString();

    this.db
      .prepare(
        `INSERT INTO routine_logs (household_id, routine_id, log_date, completed, completed_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(household_id, routine_id, log_date) DO UPDATE SET
           completed = excluded.completed,
           completed_at = excluded.completed_at`
      )
      .run(householdId, routineId, logDate, nextState, now);

    return nextState === 1;
  }

  getWeeklyCompletionCount(householdId: string, sinceDate: string): number {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) AS total FROM routine_logs
         WHERE household_id = ? AND log_date >= ? AND completed = 1`
      )
      .get(householdId, sinceDate) as { total?: number } | undefined;
    return row?.total ?? 0;
  }

  getActiveHackIds(householdId: string): string[] {
    const rows = this.db
      .prepare(
        `SELECT hack_id FROM hack_adoptions
         WHERE household_id = ? AND status = 'active'`
      )
      .all(householdId) as Array<{ hack_id: string }>;
    return rows.map((r) => r.hack_id);
  }

  toggleHackAdoption(householdId: string, hackId: string): boolean {
    const existing = this.db
      .prepare(
        `SELECT status FROM hack_adoptions
         WHERE household_id = ? AND hack_id = ?`
      )
      .get(householdId, hackId) as { status: string } | undefined;

    const nextActive = existing?.status !== "active";
    const status = nextActive ? "active" : "inactive";
    const now = new Date().toISOString();

    this.db
      .prepare(
        `INSERT INTO hack_adoptions (household_id, hack_id, status, adopted_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(household_id, hack_id) DO UPDATE SET
           status = excluded.status,
           adopted_at = excluded.adopted_at`
      )
      .run(householdId, hackId, status, now);

    return nextActive;
  }
}

export class SqliteAssistantRepository implements AssistantRepository {
  constructor(private readonly db: DatabaseSync) {}

  listRecent(householdId: string, limit = 20): StoredAssistantMessage[] {
    const rows = this.db
      .prepare(
        `SELECT id, household_id, role, content, aqi_context, created_at
         FROM assistant_messages
         WHERE household_id = ?
         ORDER BY id DESC
         LIMIT ?`
      )
      .all(householdId, limit) as Array<{
      id: number;
      household_id: string;
      role: "user" | "assistant";
      content: string;
      aqi_context: number | null;
      created_at: string;
    }>;

    return rows.reverse().map((r) => ({
      id: r.id,
      householdId: r.household_id,
      role: r.role,
      content: r.content,
      aqiContext: r.aqi_context,
      createdAt: r.created_at,
    }));
  }

  append(
    householdId: string,
    role: "user" | "assistant",
    content: string,
    aqiContext: number | null
  ): StoredAssistantMessage {
    const createdAt = new Date().toISOString();
    const result = this.db
      .prepare(
        `INSERT INTO assistant_messages (household_id, role, content, aqi_context, created_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(householdId, role, content, aqiContext, createdAt);

    return {
      id: Number(result.lastInsertRowid),
      householdId,
      role,
      content,
      aqiContext,
      createdAt,
    };
  }

  clear(householdId: string): void {
    this.db
      .prepare("DELETE FROM assistant_messages WHERE household_id = ?")
      .run(householdId);
  }
}
