import { Hono } from "hono";
import type { AssistantReply } from "../../shared/types.js";
import type {
  AssistantRepository,
  HouseholdRepository,
  PlannerRepository,
} from "../db/repositories.js";
import type { AirQualityService } from "../services/airQualityApi.js";
import type { AssistantService } from "../services/geminiClient.js";
import { resolveHouseholdId, sanitizeUserText } from "../http/context.js";

export function createAssistantRoutes(
  householdRepo: HouseholdRepository,
  plannerRepo: PlannerRepository,
  assistantRepo: AssistantRepository,
  airService: AirQualityService,
  assistantService: AssistantService
): Hono {
  const router = new Hono();

  router.get("/history", (c) => {
    const householdId = resolveHouseholdId(c.req.header("x-household-id"));
    householdRepo.getOrCreateDefault(householdId);
    const messages = assistantRepo.listRecent(householdId, 20);
    return c.json({ messages }, 200);
  });

  router.delete("/history", (c) => {
    const householdId = resolveHouseholdId(c.req.header("x-household-id"));
    assistantRepo.clear(householdId);
    return c.json({ cleared: true }, 200);
  });

  router.post("/", async (c) => {
    const householdId = resolveHouseholdId(c.req.header("x-household-id"));
    const body = (await c.req.json().catch(() => null)) as { question?: unknown } | null;
    const question = sanitizeUserText(body?.question, 500);

    if (question.length < 2) {
      return c.json({ error: "Please enter a question between 2 and 500 characters." }, 400);
    }

    const profile = householdRepo.getOrCreateDefault(householdId);
    const today = new Date().toISOString().slice(0, 10);
    const completedRoutineIds = plannerRepo.getCompletedRoutineIds(householdId, today);
    const activeHackIds = plannerRepo.getActiveHackIds(householdId);

    const { snapshot } = await airService.getAirQuality({
      city: profile.cityName,
      lat: profile.latitude,
      lon: profile.longitude,
      name: profile.cityName,
    });

    assistantRepo.append(householdId, "user", question, snapshot.usAqi);

    const reply = await assistantService.answer(question, {
      profile,
      air: snapshot,
      activeHackIds,
      completedRoutineIds,
    });

    const savedAssistantMsg = assistantRepo.append(
      householdId,
      "assistant",
      reply.answer,
      snapshot.usAqi
    );

    const payload: AssistantReply = {
      answer: reply.answer,
      actionHints: reply.actionHints,
      mode: reply.mode,
      message: {
        id: savedAssistantMsg.id,
        role: savedAssistantMsg.role,
        content: savedAssistantMsg.content,
        aqiContext: savedAssistantMsg.aqiContext,
        createdAt: savedAssistantMsg.createdAt,
      },
    };

    return c.json(payload, 200);
  });

  return router;
}
