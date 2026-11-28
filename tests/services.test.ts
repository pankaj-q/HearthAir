import { afterEach, describe, expect, it, vi } from "vitest";
import { CITY_PRESETS, buildPresetSnapshot } from "../shared/aqi.js";
import { createDatabase } from "../server/db/client.js";
import { SqliteAirSnapshotRepository, createDefaultHousehold } from "../server/db/repositories.js";
import { MemoryLruCache, SwrCacheService } from "../server/infra/cache.js";
import { CircuitBreaker } from "../server/infra/circuitBreaker.js";
import { AirQualityService, mapOpenMeteoResponse } from "../server/services/airQualityApi.js";
import { AssistantService } from "../server/services/geminiClient.js";

describe("Backend Services", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("maps Open-Meteo API payload into rounded AirSnapshot hourly curves", () => {
    const mapped = mapOpenMeteoResponse(
      { slug: "milan", name: "Milan", lat: 45.46, lon: 9.19 },
      {
        current: { pm2_5: 42.34, pm10: 61.2, us_aqi: 118, nitrogen_dioxide: 39.6 },
        hourly: {
          time: ["2026-11-28T00:00", "2026-11-28T01:00"],
          pm2_5: [45.12, 41.88],
          us_aqi: [124, 117],
        },
      }
    );

    expect(mapped.pm25).toBe(42.3);
    expect(mapped.usAqi).toBe(118);
    expect(mapped.severity).toBe("sensitive");
    expect(mapped.hourly).toHaveLength(2);
    expect(mapped.hourly[0].hourLabel).toBe("00:00");
  });

  it("falls back to persisted SQLite snapshot when Open-Meteo fails", async () => {
    const dbClient = createDatabase(":memory:");
    const repo = new SqliteAirSnapshotRepository(dbClient.db);
    const cachedDelhi = {
      ...buildPresetSnapshot(CITY_PRESETS[0]),
      pm25: 133,
      source: "open-meteo" as const,
    };
    repo.save(cachedDelhi);

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network offline")));

    const service = new AirQualityService(
      new SwrCacheService(new MemoryLruCache(10)),
      new CircuitBreaker({ name: "open-meteo-test", failureThreshold: 2 }),
      repo,
      60_000,
      120_000
    );

    const res = await service.getAirQuality({ city: "Delhi" });
    expect(res.snapshot.pm25).toBe(133);
    expect(res.cacheStatus).toBe("MISS");

    dbClient.close();
  });

  it("falls back to deterministic engine when no Gemini API key is configured", async () => {
    const service = new AssistantService(
      undefined,
      new CircuitBreaker({ name: "gemini-test", failureThreshold: 2 })
    );

    const reply = await service.answer("Best time to open windows?", {
      profile: createDefaultHousehold("hh-svc-test"),
      air: buildPresetSnapshot(CITY_PRESETS[0]),
      activeHackIds: [],
      completedRoutineIds: [],
    });

    expect(reply.mode).toBe("deterministic");
    expect(reply.answer).toContain("Delhi");
    expect(reply.actionHints.length).toBeGreaterThan(0);
  });

  it("uses preset fallback when both Open-Meteo and SQLite cache miss", async () => {
    const dbClient = createDatabase(":memory:");
    const repo = new SqliteAirSnapshotRepository(dbClient.db);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));

    const service = new AirQualityService(
      new SwrCacheService(new MemoryLruCache(10)),
      new CircuitBreaker({ name: "open-meteo-preset", failureThreshold: 2 }),
      repo,
      60_000,
      120_000
    );

    const res = await service.getAirQuality({ lat: 45.4642, lon: 9.19, name: "Custom Milan" });
    expect(res.snapshot.source).toBe("preset");
    expect(res.snapshot.cityName).toBe("Custom Milan");

    dbClient.close();
  });
});
