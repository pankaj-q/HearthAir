import type {
  AirSnapshot,
  AssistantHistoryItem,
  AssistantReply,
  CityPreset,
  FamilyProfile,
  FamilyStateResponse,
  HealthReadinessResponse,
} from "@shared/types";

const HOUSEHOLD_STORAGE_KEY = "hearthair_household_id";

export function getOrCreateHouseholdId(): string {
  try {
    const existing = window.localStorage.getItem(HOUSEHOLD_STORAGE_KEY);
    if (existing && existing.length >= 8) return existing;
    const generated = `hh-${crypto.randomUUID().slice(0, 12)}`;
    window.localStorage.setItem(HOUSEHOLD_STORAGE_KEY, generated);
    return generated;
  } catch {
    return "hh-browser-session";
  }
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const householdId = getOrCreateHouseholdId();
  const headers = new Headers(init?.headers);
  headers.set("X-Household-Id", householdId);
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(path, { ...init, headers });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(errBody?.error || `Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export const hearthApi = {
  getHealthReady: () => apiRequest<HealthReadinessResponse>("/api/v1/health/ready"),

  getAirQuality: (params: { city?: string; lat?: number; lon?: number; name?: string }) => {
    const search = new URLSearchParams();
    if (params.city) search.set("city", params.city);
    if (params.lat !== undefined) search.set("lat", String(params.lat));
    if (params.lon !== undefined) search.set("lon", String(params.lon));
    if (params.name) search.set("name", params.name);
    return apiRequest<AirSnapshot>(`/api/v1/air-quality?${search.toString()}`);
  },

  searchCities: (query: string) =>
    apiRequest<{ cities: CityPreset[] }>(
      `/api/v1/air-quality/cities?q=${encodeURIComponent(query)}`
    ),

  getFamilyState: () => apiRequest<FamilyStateResponse>("/api/v1/family/state"),

  updateProfile: (patch: Partial<FamilyProfile>) =>
    apiRequest<FamilyStateResponse>("/api/v1/family/profile", {
      method: "PUT",
      body: JSON.stringify(patch),
    }),

  toggleRoutine: (routineId: string) =>
    apiRequest<FamilyStateResponse>(`/api/v1/family/routines/${encodeURIComponent(routineId)}/toggle`, {
      method: "POST",
    }),

  toggleHack: (hackId: string) =>
    apiRequest<FamilyStateResponse>(`/api/v1/family/hacks/${encodeURIComponent(hackId)}/toggle`, {
      method: "POST",
    }),

  getAssistantHistory: () =>
    apiRequest<{ messages: AssistantHistoryItem[] }>("/api/v1/assistant/history"),

  clearAssistantHistory: () =>
    apiRequest<{ cleared: boolean }>("/api/v1/assistant/history", {
      method: "DELETE",
    }),

  askAssistant: (question: string) =>
    apiRequest<AssistantReply>("/api/v1/assistant", {
      method: "POST",
      body: JSON.stringify({ question }),
    }),
};
