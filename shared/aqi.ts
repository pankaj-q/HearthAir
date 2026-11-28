import type {
  AirSnapshot,
  AqiSeverity,
  CityPreset,
  HourlyAirPoint,
  VentilationWindow,
} from "./types.js";

export const CITY_PRESETS: CityPreset[] = [
  {
    slug: "delhi",
    name: "Delhi",
    country: "India",
    latitude: 28.6139,
    longitude: 77.209,
    baselinePm25: 142,
    baselineUsAqi: 196,
    no2: 54,
  },
  {
    slug: "lahore",
    name: "Lahore",
    country: "Pakistan",
    latitude: 31.5204,
    longitude: 74.3587,
    baselinePm25: 158,
    baselineUsAqi: 208,
    no2: 58,
  },
  {
    slug: "salt-lake-city",
    name: "Salt Lake City",
    country: "USA",
    latitude: 40.7608,
    longitude: -111.891,
    baselinePm25: 44,
    baselineUsAqi: 122,
    no2: 38,
  },
  {
    slug: "milan",
    name: "Milan",
    country: "Italy",
    latitude: 45.4642,
    longitude: 9.19,
    baselinePm25: 48,
    baselineUsAqi: 132,
    no2: 46,
  },
  {
    slug: "krakow",
    name: "Krakow",
    country: "Poland",
    latitude: 50.0647,
    longitude: 19.945,
    baselinePm25: 56,
    baselineUsAqi: 151,
    no2: 42,
  },
  {
    slug: "london",
    name: "London",
    country: "UK",
    latitude: 51.5072,
    longitude: -0.1276,
    baselinePm25: 14,
    baselineUsAqi: 55,
    no2: 26,
  },
];

export function slugifyCity(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function findCityPreset(query: string): CityPreset | undefined {
  const normalized = slugifyCity(query);
  return CITY_PRESETS.find(
    (c) => c.slug === normalized || slugifyCity(c.name) === normalized
  );
}

/**
 * Classifies air severity using both PM2.5 (ug/m3) and US AQI thresholds.
 */
export function classifyAqiSeverity(pm25: number, usAqi: number): AqiSeverity {
  if (usAqi >= 151 || pm25 >= 55.5) return "unhealthy";
  if (usAqi >= 101 || pm25 >= 35.5) return "sensitive";
  if (usAqi >= 51 || pm25 >= 12.1) return "moderate";
  return "good";
}

export interface AqiGuidance {
  label: string;
  shortAction: string;
  outdoorAdvice: string;
  maskAdvice: string;
}

export function getAqiGuidance(severity: AqiSeverity, hasSensitiveGroup: boolean): AqiGuidance {
  switch (severity) {
    case "good":
      return {
        label: "Clean Air",
        shortAction: "Cross-ventilate rooms today",
        outdoorAdvice: "Great window for school walks, stroller time, and outdoor play.",
        maskAdvice: "No mask needed outdoors.",
      };
    case "moderate":
      return {
        label: "Moderate Haze",
        shortAction: hasSensitiveGroup
          ? "Watch evening buildup"
          : "Normal outdoor pace, filter indoors",
        outdoorAdvice: hasSensitiveGroup
          ? "Keep strenuous outdoor play to early afternoon when inversion lifts."
          : "Safe for outdoor routines; avoid busy roadside idling.",
        maskAdvice: hasSensitiveGroup ? "Optional KF94/N95 near heavy traffic." : "Optional.",
      };
    case "sensitive":
      return {
        label: "Smog Advisory",
        shortAction: "Seal drafts & limit peak-traffic play",
        outdoorAdvice:
          "Shorten outdoor play for kids/elderly; shift errands to the cleanest midday slot.",
        maskAdvice: "Well-fitted N95 / KF94 recommended for commutes.",
      };
    case "unhealthy":
      return {
        label: "Heavy Winter Smog",
        shortAction: "Keep windows sealed & run filtration",
        outdoorAdvice:
          "Move kids' activity indoors. Keep outdoor trips brief and away from main roads.",
        maskAdvice: "Snug N95 / KN95 strongly recommended for everyone outdoors.",
      };
  }
}

/**
 * Generates a realistic 24h winter thermal-inversion diurnal curve for preset fallback:
 * higher PM2.5 during morning/evening inversions, lowest between 13:00 and 16:00.
 */
export function buildPresetSnapshot(preset: CityPreset): AirSnapshot {
  const factors = [
    1.18, 1.16, 1.12, 1.08, 1.06, 1.12, // 00-05
    1.22, 1.28, 1.24, 1.14, 1.0, 0.86, // 06-11
    0.74, 0.66, 0.62, 0.65, 0.75, 0.92, // 12-17
    1.08, 1.2, 1.26, 1.25, 1.22, 1.2, // 18-23
  ];

  const hourly: HourlyAirPoint[] = factors.map((factor, hour24) => {
    const pm25 = Math.round(preset.baselinePm25 * factor * 10) / 10;
    const usAqi = Math.max(15, Math.round(preset.baselineUsAqi * factor));
    return {
      hour24,
      hourLabel: `${String(hour24).padStart(2, "0")}:00`,
      pm25,
      usAqi,
    };
  });

  return {
    citySlug: preset.slug,
    cityName: preset.name,
    pm25: preset.baselinePm25,
    pm10: Math.round(preset.baselinePm25 * 1.45),
    usAqi: preset.baselineUsAqi,
    no2: preset.no2,
    severity: classifyAqiSeverity(preset.baselinePm25, preset.baselineUsAqi),
    source: "preset",
    fetchedAt: new Date().toISOString(),
    hourly,
  };
}

/**
 * Identifies the cleanest 2-hour daytime window (08:00-19:00) for brief airing out,
 * or recommends keeping windows sealed all day during severe smog.
 */
export function computeVentilationWindow(hourly: HourlyAirPoint[]): VentilationWindow {
  const daytime = hourly.filter((h) => h.hour24 >= 8 && h.hour24 <= 18);
  const candidates = daytime.length >= 2 ? daytime : hourly;

  if (candidates.length === 0) {
    return {
      bestStartHour: 13,
      bestEndHour: 15,
      bestWindowLabel: "13:00–15:00",
      minPm25: 35,
      shouldKeepClosedAllDay: false,
      summary: "Default midday window when thermal inversion weakens.",
    };
  }

  let bestStart = candidates[0].hour24;
  let bestAvg = Number.POSITIVE_INFINITY;
  let minPm25 = Number.POSITIVE_INFINITY;

  for (let i = 0; i < candidates.length - 1; i += 1) {
    const pairAvg = (candidates[i].pm25 + candidates[i + 1].pm25) / 2;
    if (pairAvg < bestAvg) {
      bestAvg = pairAvg;
      bestStart = candidates[i].hour24;
      minPm25 = Math.min(candidates[i].pm25, candidates[i + 1].pm25);
    }
  }

  const bestEnd = (bestStart + 2) % 24;
  const label = `${String(bestStart).padStart(2, "0")}:00–${String(bestEnd).padStart(2, "0")}:00`;
  const shouldKeepClosedAllDay = bestAvg >= 55;

  return {
    bestStartHour: bestStart,
    bestEndHour: bestEnd,
    bestWindowLabel: label,
    minPm25: Math.round(minPm25),
    shouldKeepClosedAllDay,
    summary: shouldKeepClosedAllDay
      ? `Even the cleanest slot (${label}, ~${Math.round(bestAvg)} µg/m³) stays unhealthy—keep windows sealed and rely on filtration.`
      : `Lowest outdoor PM2.5 is around ${label} (~${Math.round(bestAvg)} µg/m³). Crack windows 10–15 min for fresh CO₂ exchange, then close.`,
  };
}
