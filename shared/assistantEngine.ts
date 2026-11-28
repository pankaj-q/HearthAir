import { computeVentilationWindow, getAqiGuidance } from "./aqi.js";
import type { AirSnapshot, FamilyProfile } from "./types.js";

export interface AssistantContext {
  profile: FamilyProfile;
  air: AirSnapshot;
  activeHackIds: string[];
  completedRoutineIds: string[];
}

export interface DeterministicAssistantResult {
  answer: string;
  actionHints: string[];
}

/**
 * Grounded, zero-latency Winter Smog Reasoning Engine used when no LLM key is
 * configured or as a reliable fallback if upstream AI is unavailable.
 */
export function generateDeterministicAssistantReply(
  question: string,
  ctx: AssistantContext
): DeterministicAssistantResult {
  const q = question.toLowerCase();
  const hasSensitive = ctx.profile.kidsCount > 0 || ctx.profile.hasAsthmaOrElderly;
  const guidance = getAqiGuidance(ctx.air.severity, hasSensitive);
  const vent = computeVentilationWindow(ctx.air.hourly);
  const pm25 = Math.round(ctx.air.pm25);

  if (q.includes("window") || q.includes("ventilat") || q.includes("open") || q.includes("air out")) {
    return {
      answer: `In ${ctx.profile.cityName} right now, PM2.5 is ${pm25} µg/m³ (US AQI ${ctx.air.usAqi} — ${guidance.label}). ${vent.summary}`,
      actionHints: [
        vent.shouldKeepClosedAllDay
          ? "Keep windows closed & seal door gaps"
          : `Crack windows briefly at ${vent.bestWindowLabel}`,
        "Use kitchen range hood during dinner prep",
      ],
    };
  }

  if (
    q.includes("walk") ||
    q.includes("outside") ||
    q.includes("play") ||
    q.includes("park") ||
    q.includes("run") ||
    q.includes("school")
  ) {
    const kidNote =
      ctx.profile.kidsCount > 0
        ? ` With ${ctx.profile.kidsCount} child(ren) at home, avoid strenuous outdoor play near main roads.`
        : "";
    return {
      answer: `${guidance.outdoorAdvice}${kidNote} Mask note: ${guidance.maskAdvice} If heading out, aim for ${vent.bestWindowLabel} when dispersion is highest.`,
      actionHints: [
        `Target outdoor slot: ${vent.bestWindowLabel}`,
        ctx.profile.commuteMode === "car_mixed"
          ? "Use car Recirculate mode in traffic"
          : "Choose side streets away from heavy traffic",
      ],
    };
  }

  if (q.includes("cook") || q.includes("kitchen") || q.includes("stove") || q.includes("smoke")) {
    return {
      answer: `Cooking on unvented gas or frying oils can spike indoor PM2.5 above ${pm25} µg/m³ inside minutes. Keep lids on, cook on back burners, run your vented exhaust hood 2 minutes before starting, and shift boiling/reheating to an electric kettle or microwave.`,
      actionHints: [
        "Use back burners + lids",
        "Electric kettle / pressure cooker swap",
      ],
    };
  }

  if (
    q.includes("purifier") ||
    q.includes("sleep") ||
    q.includes("bedroom") ||
    q.includes("diy") ||
    q.includes("filter") ||
    q.includes("plant")
  ) {
    const purifierTip = ctx.profile.hasHepaPurifier
      ? "Since you already have a HEPA purifier, move it into the closed bedroom 60 minutes before bedtime on medium-high."
      : "Without a commercial purifier, a $50 DIY Corsi-Rosenthal box (4× MERV-13 filters + box fan) cleans a closed bedroom just as effectively. Skip houseplants—they don't remove winter PM2.5.";
    return {
      answer: `${purifierTip} Closing one sleeping zone and blocking the under-door gap with a rolled towel cuts the volume your filter has to clean by ~70%.`,
      actionHints: [
        "Set up 1-room clean-air sleep zone",
        "Damp-mop instead of dry sweeping",
      ],
    };
  }

  if (q.includes("heat") || q.includes("wood") || q.includes("fire") || q.includes("warm")) {
    const woodWarning =
      ctx.profile.heatingSource === "wood_or_pellet"
        ? "Because your household uses wood/pellet heating, pausing fires on inversion days is the single highest-impact neighborhood emission cut you can make."
        : "Keep your chimney damper closed if you have an unused fireplace so cold outdoor smog doesn't downdraft indoors.";
    return {
      answer: `${woodWarning} Lowering the thermostat 1°C with thermal layers and sealing window drafts saves energy without sacrificing comfort.`,
      actionHints: [
        "Seal window & door drafts",
        "Pause wood burning on smog alerts",
      ],
    };
  }

  return {
    answer: `Current briefing for ${ctx.profile.cityName}: PM2.5 is ${pm25} µg/m³ (${guidance.label}). Priority today: ${guidance.shortAction}. Cleanest outdoor window is ${vent.bestWindowLabel}. You have ${ctx.activeHackIds.length} indoor hack(s) active and ${ctx.completedRoutineIds.length} routine(s) checked off today.`,
    actionHints: [
      `Cleanest window: ${vent.bestWindowLabel}`,
      guidance.shortAction,
    ],
  };
}
