import { GoogleGenAI } from "@google/genai";
import { computeVentilationWindow, getAqiGuidance } from "../../shared/aqi.js";
import {
  generateDeterministicAssistantReply,
  type AssistantContext,
} from "../../shared/assistantEngine.js";
import type { CircuitBreaker } from "../infra/circuitBreaker.js";

export interface AssistantServiceResult {
  answer: string;
  actionHints: string[];
  mode: "gemini" | "deterministic";
}

function buildSystemInstruction(ctx: AssistantContext): string {
  const vent = computeVentilationWindow(ctx.air.hourly);
  const hasSensitive = ctx.profile.kidsCount > 0 || ctx.profile.hasAsthmaOrElderly;
  const guidance = getAqiGuidance(ctx.air.severity, hasSensitive);

  return [
    "You are HearthAir, a calm, practical family advisor for navigating winter smog.",
    "Give concise, evidence-based advice (max 4 short sentences) tailored to the family's exact air quality and home setup.",
    "Never recommend houseplants for PM2.5 removal. Favor mechanical filtration (HEPA or DIY Corsi-Rosenthal), source control, and timed ventilation.",
    `Context: City=${ctx.profile.cityName}, PM2.5=${ctx.air.pm25} ug/m3, US_AQI=${ctx.air.usAqi} (${guidance.label}),`,
    `Cleanest_Window=${vent.bestWindowLabel}, Kids=${ctx.profile.kidsCount}, Sensitive_Respiratory=${ctx.profile.hasAsthmaOrElderly},`,
    `Heating=${ctx.profile.heatingSource}, Commute=${ctx.profile.commuteMode}, Has_HEPA=${ctx.profile.hasHepaPurifier}.`,
  ].join(" ");
}

function extractTextOutputs(outputs: Array<{ type: string; text?: string }> | undefined): string {
  return (outputs ?? [])
    .filter((item): item is { type: "text"; text: string } => item.type === "text" && typeof item.text === "string")
    .map((item) => item.text)
    .join("\n")
    .trim();
}

/**
 * Answers household smog questions via Gemini 4 Hydrogen when configured,
 * falling back cleanly to the deterministic local reasoning engine.
 */
export class AssistantService {
  private readonly client: GoogleGenAI | null;

  constructor(
    apiKey: string | undefined,
    private readonly breaker: CircuitBreaker
  ) {
    this.client = apiKey ? new GoogleGenAI({ apiKey }) : null;
  }

  async answer(question: string, ctx: AssistantContext): Promise<AssistantServiceResult> {
    if (!this.client) {
      const local = generateDeterministicAssistantReply(question, ctx);
      return { ...local, mode: "deterministic" };
    }

    const client = this.client;
    try {
      const answerText = await this.breaker.execute(async () => {
        const interaction = await client.interactions.create({
          model: "gemini-4-hydrogen",
          system_instruction: buildSystemInstruction(ctx),
          input: question,
          store: false,
        });

        const text = extractTextOutputs(
          interaction.outputs as Array<{ type: string; text?: string }> | undefined
        );
        if (!text) {
          throw new Error("Empty Gemini response");
        }
        return text;
      });

      const localHints = generateDeterministicAssistantReply(question, ctx).actionHints;
      return {
        answer: answerText,
        actionHints: localHints,
        mode: "gemini",
      };
    } catch {
      const fallback = generateDeterministicAssistantReply(question, ctx);
      return { ...fallback, mode: "deterministic" };
    }
  }
}
