import {
  CITY_PRESETS,
  buildPresetSnapshot,
  classifyAqiSeverity,
  findCityPreset,
  slugifyCity,
} from "../../shared/aqi.js";
import type { AirSnapshot, CityPreset, HourlyAirPoint } from "../../shared/types.js";
import type { AirSnapshotRepository } from "../db/repositories.js";
import type { SwrCacheService } from "../infra/cache.js";
import type { CircuitBreaker } from "../infra/circuitBreaker.js";

export interface AirQualityLookupParams {
  city?: string;
  lat?: number;
  lon?: number;
  name?: string;
}

export interface AirQualityResult {
  snapshot: AirSnapshot;
  cacheStatus: "HIT" | "STALE" | "MISS";
  coalesced: boolean;
}

interface TargetLocation {
  slug: string;
  name: string;
  lat: number;
  lon: number;
}

interface OpenMeteoAirResponse {
  current?: {
    pm2_5?: number;
    pm10?: number;
    us_aqi?: number;
    nitrogen_dioxide?: number;
  };
  hourly?: {
    time?: string[];
    pm2_5?: Array<number | null>;
    us_aqi?: Array<number | null>;
  };
}

interface OpenMeteoGeocodeResponse {
  results?: Array<{
    name: string;
    country?: string;
    latitude: number;
    longitude: number;
  }>;
}

function isValidCoordinates(lat?: number, lon?: number): lat is number {
  return (
    typeof lat === "number" &&
    typeof lon === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

/**
 * Normalizes an Open-Meteo air-quality payload into the shared AirSnapshot contract.
 */
export function mapOpenMeteoResponse(
  target: TargetLocation,
  data: OpenMeteoAirResponse
): AirSnapshot {
  const pm25 = Number(data.current?.pm2_5 ?? 35);
  const pm10 = Number(data.current?.pm10 ?? Math.round(pm25 * 1.4));
  const usAqi = Math.round(Number(data.current?.us_aqi ?? 95));
  const no2 = Math.round(Number(data.current?.nitrogen_dioxide ?? 28));

  const times = data.hourly?.time ?? [];
  const hourlyPm = data.hourly?.pm2_5 ?? [];
  const hourlyAqi = data.hourly?.us_aqi ?? [];

  const hourly: HourlyAirPoint[] = times.slice(0, 24).map((iso, idx) => {
    const parsedHour = Number(iso.slice(11, 13));
    const hour24 = Number.isFinite(parsedHour) ? parsedHour : idx;
    return {
      hour24,
      hourLabel: `${String(hour24).padStart(2, "0")}:00`,
      pm25: Math.round(Number(hourlyPm[idx] ?? pm25) * 10) / 10,
      usAqi: Math.round(Number(hourlyAqi[idx] ?? usAqi)),
    };
  });

  return {
    citySlug: target.slug,
    cityName: target.name,
    pm25: Math.round(pm25 * 10) / 10,
    pm10: Math.round(pm10 * 10) / 10,
    usAqi,
    no2,
    severity: classifyAqiSeverity(pm25, usAqi),
    source: "open-meteo",
    fetchedAt: new Date().toISOString(),
    hourly,
  };
}

/**
 * Fetches live city air quality via Open-Meteo with SWR caching,
 * singleflight coalescing, circuit breaking, and SQLite/preset fallbacks.
 */
export class AirQualityService {
  constructor(
    private readonly cache: SwrCacheService,
    private readonly breaker: CircuitBreaker,
    private readonly snapshotRepo: AirSnapshotRepository,
    private readonly ttlMs: number,
    private readonly staleMs: number
  ) {}

  async getAirQuality(params: AirQualityLookupParams): Promise<AirQualityResult> {
    const target = await this.resolveCoordinates(params);
    // Quantize lat/lon to ~1.1 km grid so micro-variations cannot bust the LRU cache
    const cacheKey = `aqi:${target.slug}:${target.lat.toFixed(2)},${target.lon.toFixed(2)}`;

    const loaded = await this.cache.getOrLoad<AirSnapshot>(
      cacheKey,
      () => this.fetchWithFallback(target),
      { ttlMs: this.ttlMs, staleMs: this.staleMs }
    );

    const isCached = loaded.status === "HIT" || loaded.status === "STALE";
    return {
      snapshot: { ...loaded.value, source: isCached ? "cache" : loaded.value.source },
      cacheStatus: loaded.status,
      coalesced: loaded.coalesced,
    };
  }

  async searchCities(query: string): Promise<CityPreset[]> {
    const trimmed = query.trim();
    if (!trimmed) return CITY_PRESETS;

    const lower = trimmed.toLowerCase();
    const localMatches = CITY_PRESETS.filter(
      (c) => c.name.toLowerCase().includes(lower) || c.country.toLowerCase().includes(lower)
    );

    try {
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        trimmed
      )}&count=5&language=en&format=json`;
      const res = await fetch(geoUrl, { signal: AbortSignal.timeout(3000) });
      if (!res.ok) return localMatches;

      const data = (await res.json()) as OpenMeteoGeocodeResponse;
      const seen = new Set(localMatches.map((c) => c.slug));
      for (const item of data.results ?? []) {
        const slug = slugifyCity(item.name);
        if (!slug || seen.has(slug)) continue;
        seen.add(slug);
        localMatches.push({
          slug,
          name: item.name,
          country: item.country ?? "",
          latitude: item.latitude,
          longitude: item.longitude,
          baselinePm25: 35,
          baselineUsAqi: 100,
          no2: 30,
        });
      }
      return localMatches.slice(0, 8);
    } catch {
      return localMatches;
    }
  }

  private async resolveCoordinates(params: AirQualityLookupParams): Promise<TargetLocation> {
    if (isValidCoordinates(params.lat, params.lon) && params.lon !== undefined) {
      const name = params.name?.trim() || "Selected Location";
      return {
        slug: slugifyCity(name) || `${params.lat.toFixed(2)}-${params.lon.toFixed(2)}`,
        name,
        lat: params.lat,
        lon: params.lon,
      };
    }

    const cityQuery = params.city?.trim() || "Delhi";
    const preset = findCityPreset(cityQuery);
    if (preset) {
      return {
        slug: preset.slug,
        name: preset.name,
        lat: preset.latitude,
        lon: preset.longitude,
      };
    }

    const matches = await this.searchCities(cityQuery).catch(() => []);
    if (matches.length > 0) {
      return {
        slug: matches[0].slug,
        name: matches[0].name,
        lat: matches[0].latitude,
        lon: matches[0].longitude,
      };
    }

    const fallback = CITY_PRESETS[0];
    return {
      slug: fallback.slug,
      name: fallback.name,
      lat: fallback.latitude,
      lon: fallback.longitude,
    };
  }

  private async fetchWithFallback(target: TargetLocation): Promise<AirSnapshot> {
    try {
      const snapshot = await this.breaker.execute(async () => {
        const url =
          `https://air-quality-api.open-meteo.com/v1/air-quality` +
          `?latitude=${target.lat}&longitude=${target.lon}` +
          `&current=pm10,pm2_5,nitrogen_dioxide,us_aqi` +
          `&hourly=pm2_5,us_aqi&forecast_days=1&timezone=auto`;

        const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
        if (!res.ok) {
          throw new Error(`Open-Meteo HTTP ${res.status}`);
        }
        const data = (await res.json()) as OpenMeteoAirResponse;
        return mapOpenMeteoResponse(target, data);
      });

      this.snapshotRepo.save(snapshot);
      return snapshot;
    } catch {
      const saved = this.snapshotRepo.getLatestByCity(target.slug);
      if (saved) return saved;

      const preset = findCityPreset(target.slug) ?? CITY_PRESETS[0];
      return buildPresetSnapshot({ ...preset, name: target.name, slug: target.slug });
    }
  }
}
