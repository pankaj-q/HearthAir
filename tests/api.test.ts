import { afterAll, describe, expect, it } from "vitest";
import { createApp } from "../server/app.js";
import { loadConfig } from "../server/config.js";
import { createDatabase } from "../server/db/client.js";

describe("HearthAir REST API Integration", () => {
  const dbClient = createDatabase(":memory:");
  const config = {
    ...loadConfig({}),
    rateLimitMaxAssistant: 2,
    rateLimitWindowMs: 60_000,
  };
  const app = createApp({ dbClient, config });
  const headers = { "X-Household-Id": "hh-integration-1" };

  afterAll(() => {
    dbClient.close();
  });

  it("creates household state and persists profile, routine, and hack toggles", async () => {
    const stateRes = await app.request("/api/v1/family/state", { headers });
    expect(stateRes.status).toBe(200);
    const initial = (await stateRes.json()) as {
      profile: { cityName: string; hasHepaPurifier: boolean };
      completedRoutineIds: string[];
      activeHackIds: string[];
    };
    expect(initial.profile.cityName).toBe("Delhi");
    expect(initial.completedRoutineIds).toEqual([]);

    const profileRes = await app.request("/api/v1/family/profile", {
      method: "PUT",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        hasHepaPurifier: true,
        heatingSource: "wood_or_pellet",
      }),
    });
    expect(profileRes.status).toBe(200);

    const routineRes = await app.request(
      "/api/v1/family/routines/skip-wood-fire-inversion/toggle",
      { method: "POST", headers }
    );
    expect(routineRes.status).toBe(200);

    const hackRes = await app.request("/api/v1/family/hacks/bedroom-sanctuary-zone/toggle", {
      method: "POST",
      headers,
    });
    expect(hackRes.status).toBe(200);

    const updated = (await hackRes.json()) as {
      profile: { hasHepaPurifier: boolean; heatingSource: string };
      completedRoutineIds: string[];
      activeHackIds: string[];
      impact: { estimatedIndoorReductionPct: number; weeklyCo2AvoidedKg: number };
    };

    expect(updated.profile.hasHepaPurifier).toBe(true);
    expect(updated.profile.heatingSource).toBe("wood_or_pellet");
    expect(updated.completedRoutineIds).toContain("skip-wood-fire-inversion");
    expect(updated.activeHackIds).toContain("bedroom-sanctuary-zone");
    expect(updated.impact.estimatedIndoorReductionPct).toBeGreaterThan(50);
    expect(updated.impact.weeklyCo2AvoidedKg).toBe(9.5);
  });

  it("enforces stricter rate limits on /api/v1/assistant", async () => {
    const rlHeaders = {
      "X-Household-Id": "hh-ratelimit-test",
      "Content-Type": "application/json",
    };

    const r1 = await app.request("/api/v1/assistant", {
      method: "POST",
      headers: rlHeaders,
      body: JSON.stringify({ question: "Can we walk outside?" }),
    });
    expect(r1.status).toBe(200);
    expect(r1.headers.get("X-RateLimit-Remaining")).toBe("1");

    const r2 = await app.request("/api/v1/assistant", {
      method: "POST",
      headers: rlHeaders,
      body: JSON.stringify({ question: "What about windows?" }),
    });
    expect(r2.status).toBe(200);
    expect(r2.headers.get("X-RateLimit-Remaining")).toBe("0");

    const r3 = await app.request("/api/v1/assistant", {
      method: "POST",
      headers: rlHeaders,
      body: JSON.stringify({ question: "One more?" }),
    });
    expect(r3.status).toBe(429);
    expect(r3.headers.get("Retry-After")).toBeTruthy();
  });

  it("clears persisted assistant conversation history", async () => {
    const clearHeaders = {
      "X-Household-Id": "hh-clear-test",
      "Content-Type": "application/json",
    };

    await app.request("/api/v1/assistant", {
      method: "POST",
      headers: clearHeaders,
      body: JSON.stringify({ question: "Best time to open windows?" }),
    });

    const delRes = await app.request("/api/v1/assistant/history", {
      method: "DELETE",
      headers: clearHeaders,
    });
    expect(delRes.status).toBe(200);

    const histRes = await app.request("/api/v1/assistant/history", {
      headers: clearHeaders,
    });
    const histBody = (await histRes.json()) as { messages: unknown[] };
    expect(histBody.messages).toEqual([]);
  });

  it("enforces security headers, CSP, body size caps, coordinate bounds, and JSON 404s", async () => {
    const res = await app.request("/api/v1/health/live");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
    expect(res.headers.get("Content-Security-Policy")).toContain("default-src 'self'");
    expect(res.headers.get("Permissions-Policy")).toContain("camera=()");

    const badCoordRes = await app.request("/api/v1/family/profile", {
      method: "PUT",
      headers: { "X-Household-Id": "hh-sec", "Content-Type": "application/json" },
      body: JSON.stringify({ latitude: 999 }),
    });
    expect(badCoordRes.status).toBe(400);

    const unknownRoutineRes = await app.request("/api/v1/family/routines/nonexistent/toggle", {
      method: "POST",
      headers: { "X-Household-Id": "hh-sec" },
    });
    expect(unknownRoutineRes.status).toBe(404);

    const bigPayload = JSON.stringify({ question: "a".repeat(20_000) });
    const tooBigRes = await app.request("/api/v1/assistant", {
      method: "POST",
      headers: { "X-Household-Id": "hh-sec", "Content-Type": "application/json" },
      body: bigPayload,
    });
    expect(tooBigRes.status).toBe(413);

    const aqiRes = await app.request("/api/v1/air-quality?city=Delhi");
    expect(aqiRes.status).toBe(200);
    const etag = aqiRes.headers.get("ETag");
    expect(etag).toBeTruthy();

    const notModifiedRes = await app.request("/api/v1/air-quality?city=Delhi", {
      headers: { "If-None-Match": etag! },
    });
    expect(notModifiedRes.status).toBe(304);

    const badQueryCoordRes = await app.request("/api/v1/air-quality?lat=not-a-number&lon=10");
    expect(badQueryCoordRes.status).toBe(400);

    const citiesRes = await app.request("/api/v1/air-quality/cities?q=milan");
    expect(citiesRes.status).toBe(200);
    const citiesBody = (await citiesRes.json()) as { cities: Array<{ slug: string }> };
    expect(citiesBody.cities.some((c) => c.slug === "milan")).toBe(true);

    const unknownHackRes = await app.request("/api/v1/family/hacks/nonexistent/toggle", {
      method: "POST",
      headers: { "X-Household-Id": "hh-sec" },
    });
    expect(unknownHackRes.status).toBe(404);

    const shortQuestionRes = await app.request("/api/v1/assistant", {
      method: "POST",
      headers: { "X-Household-Id": "hh-sec", "Content-Type": "application/json" },
      body: JSON.stringify({ question: "a" }),
    });
    expect(shortQuestionRes.status).toBe(400);

    const prodApp = createApp({
      dbClient,
      config: { ...config, nodeEnv: "production" },
    });
    const missingApiRes = await prodApp.request("/api/v1/does-not-exist");
    expect(missingApiRes.status).toBe(404);
    const missingBody = (await missingApiRes.json()) as { error: string };
    expect(missingBody.error).toBe("Not Found");
  });
});
