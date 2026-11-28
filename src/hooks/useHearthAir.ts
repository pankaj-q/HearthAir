import { useCallback, useEffect, useRef, useState } from "react";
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

/**
 * Coordinates household state, live air-quality snapshots, and advisor interactions.
 */
export function useHearthAir() {
  const optimisticIdRef = useRef(-1);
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

  const runAction = useCallback(
    async <T,>(
      task: () => Promise<T>,
      onSuccess: (result: T, prev: UseHearthAirState) => UseHearthAirState,
      fallbackError: string
    ) => {
      setState((prev) => ({ ...prev, busyAction: true, error: null }));
      try {
        const result = await task();
        setState((prev) => onSuccess(result, { ...prev, busyAction: false }));
      } catch (err) {
        setState((prev) => ({
          ...prev,
          busyAction: false,
          error: err instanceof Error ? err.message : fallbackError,
        }));
      }
    },
    []
  );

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
      await runAction(
        () =>
          Promise.all([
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
          ]),
        ([familyState, air], prev) => ({
          ...prev,
          familyState,
          air,
          statusMessage: `Switched briefing to ${city.name}.`,
        }),
        "Could not switch city."
      );
      void refreshHealth();
    },
    [refreshHealth, runAction]
  );

  const saveProfile = useCallback(
    async (patch: Partial<FamilyProfile>) => {
      await runAction(
        () => hearthApi.updateProfile(patch),
        (familyState, prev) => ({
          ...prev,
          familyState,
          statusMessage: "Household setup saved and routines re-ranked.",
        }),
        "Could not save profile."
      );
      void refreshHealth();
    },
    [refreshHealth, runAction]
  );

  const toggleRoutine = useCallback(
    (routineId: string) =>
      runAction(
        () => hearthApi.toggleRoutine(routineId),
        (familyState, prev) => ({ ...prev, familyState }),
        "Could not update routine."
      ),
    [runAction]
  );

  const toggleHack = useCallback(
    (hackId: string) =>
      runAction(
        () => hearthApi.toggleHack(hackId),
        (familyState, prev) => ({ ...prev, familyState }),
        "Could not update indoor hack."
      ),
    [runAction]
  );

  const askAssistant = useCallback(
    async (question: string) => {
      const trimmed = question.trim();
      if (!trimmed) return;

      const tempId = optimisticIdRef.current;
      optimisticIdRef.current -= 1;

      const optimisticUser: AssistantHistoryItem = {
        id: tempId,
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
