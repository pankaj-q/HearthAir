import { useCallback, useEffect, useState } from "react";
import type {
  AirSnapshot,
  AssistantHistoryItem,
  CityPreset,
  FamilyProfile,
  FamilyStateResponse,
  HealthReadinessResponse,
} from "@shared/types";
import { hearthApi } from "@/api/client";

export interface UseHearthAirState {
  air: AirSnapshot | null;
  familyState: FamilyStateResponse | null;
  messages: AssistantHistoryItem[];
  actionHints: string[];
  assistantMode: "gemini" | "deterministic";
  health: HealthReadinessResponse | null;
  loading: boolean;
  busyAction: boolean;
  assistantLoading: boolean;
  error: string | null;
  statusMessage: string | null;
}

export function useHearthAir() {
  const [state, setState] = useState<UseHearthAirState>({
    air: null,
    familyState: null,
    messages: [],
    actionHints: [],
    assistantMode: "deterministic",
    health: null,
    loading: true,
    busyAction: false,
    assistantLoading: false,
    error: null,
    statusMessage: null,
  });

  useEffect(() => {
    if (!state.statusMessage) return;
    const timer = window.setTimeout(() => {
      setState((prev) => ({ ...prev, statusMessage: null }));
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [state.statusMessage]);

  const refreshHealth = useCallback(async () => {
    try {
      const health = await hearthApi.getHealthReady();
      setState((prev) => ({ ...prev, health }));
    } catch {
      // Keep previous health state if transient error
    }
  }, []);

  const loadAll = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const familyState = await hearthApi.getFamilyState();
      const [air, history, health] = await Promise.all([
        hearthApi.getAirQuality({
          city: familyState.profile.cityName,
          lat: familyState.profile.latitude,
          lon: familyState.profile.longitude,
          name: familyState.profile.cityName,
        }),
        hearthApi.getAssistantHistory(),
        hearthApi.getHealthReady().catch(() => null),
      ]);

      setState((prev) => ({
        ...prev,
        air,
        familyState,
        messages: history.messages,
        health,
        loading: false,
      }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        loading: false,
        error: err instanceof Error ? err.message : "Failed to load HearthAir data.",
      }));
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const selectCity = useCallback(
    async (city: CityPreset) => {
      setState((prev) => ({ ...prev, busyAction: true, error: null }));
      try {
        const [familyState, air] = await Promise.all([
          hearthApi.updateProfile({
            citySlug: city.slug,
            cityName: city.name,
            latitude: city.latitude,
            longitude: city.longitude,
          }),
          hearthApi.getAirQuality({
            city: city.name,
            lat: city.latitude,
            lon: city.longitude,
            name: city.name,
          }),
        ]);
        setState((prev) => ({
          ...prev,
          familyState,
          air,
          busyAction: false,
          statusMessage: `Switched briefing to ${city.name}.`,
        }));
        void refreshHealth();
      } catch (err) {
        setState((prev) => ({
          ...prev,
          busyAction: false,
          error: err instanceof Error ? err.message : "Could not switch city.",
        }));
      }
    },
    [refreshHealth]
  );

  const saveProfile = useCallback(
    async (patch: Partial<FamilyProfile>) => {
      setState((prev) => ({ ...prev, busyAction: true, error: null }));
      try {
        const familyState = await hearthApi.updateProfile(patch);
        setState((prev) => ({
          ...prev,
          familyState,
          busyAction: false,
          statusMessage: "Household setup saved and routines re-ranked.",
        }));
        void refreshHealth();
      } catch (err) {
        setState((prev) => ({
          ...prev,
          busyAction: false,
          error: err instanceof Error ? err.message : "Could not save profile.",
        }));
      }
    },
    [refreshHealth]
  );

  const toggleRoutine = useCallback(async (routineId: string) => {
    setState((prev) => ({ ...prev, busyAction: true, error: null }));
    try {
      const familyState = await hearthApi.toggleRoutine(routineId);
      setState((prev) => ({ ...prev, familyState, busyAction: false }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        busyAction: false,
        error: err instanceof Error ? err.message : "Could not update routine.",
      }));
    }
  }, []);

  const toggleHack = useCallback(async (hackId: string) => {
    setState((prev) => ({ ...prev, busyAction: true, error: null }));
    try {
      const familyState = await hearthApi.toggleHack(hackId);
      setState((prev) => ({ ...prev, familyState, busyAction: false }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        busyAction: false,
        error: err instanceof Error ? err.message : "Could not update indoor hack.",
      }));
    }
  }, []);

  const askAssistant = useCallback(
    async (question: string) => {
      const trimmed = question.trim();
      if (!trimmed) return;

      const optimisticUser: AssistantHistoryItem = {
        id: Date.now(),
        role: "user",
        content: trimmed,
        aqiContext: state.air?.usAqi ?? null,
        createdAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        assistantLoading: true,
        error: null,
        messages: [...prev.messages, optimisticUser],
      }));

      try {
        const reply = await hearthApi.askAssistant(trimmed);
        setState((prev) => ({
          ...prev,
          assistantLoading: false,
          actionHints: reply.actionHints,
          assistantMode: reply.mode,
          messages: [...prev.messages, reply.message],
        }));
        void refreshHealth();
      } catch (err) {
        setState((prev) => ({
          ...prev,
          assistantLoading: false,
          error: err instanceof Error ? err.message : "Assistant request failed.",
        }));
      }
    },
    [state.air?.usAqi, refreshHealth]
  );

  const clearAssistant = useCallback(async () => {
    try {
      await hearthApi.clearAssistantHistory();
      setState((prev) => ({
        ...prev,
        messages: [],
        actionHints: [],
        statusMessage: "Advisor conversation cleared.",
      }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        error: err instanceof Error ? err.message : "Could not clear conversation.",
      }));
    }
  }, []);

  return {
    ...state,
    reload: loadAll,
    refreshHealth,
    selectCity,
    saveProfile,
    toggleRoutine,
    toggleHack,
    askAssistant,
    clearAssistant,
  };
}
