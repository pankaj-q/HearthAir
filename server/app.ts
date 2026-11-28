import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { compress } from "hono/compress";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { loadConfig, type AppConfig } from "./config.js";
import type { DatabaseClient } from "./db/client.js";
import {
  SqliteAirSnapshotRepository,
  SqliteAssistantRepository,
  SqliteHouseholdRepository,
  SqlitePlannerRepository,
} from "./db/repositories.js";
import { MemoryLruCache, SwrCacheService } from "./infra/cache.js";
import { CircuitBreaker } from "./infra/circuitBreaker.js";
import {
  MemoryRateLimitStore,
  createRateLimiter,
  type RateLimitStore,
} from "./infra/rateLimiter.js";
import { createAirQualityRoutes } from "./routes/airQuality.js";
import { createAssistantRoutes } from "./routes/assistant.js";
import { createFamilyRoutes } from "./routes/family.js";
import { createHealthRoutes } from "./routes/health.js";
import { AirQualityService } from "./services/airQualityApi.js";
import { AssistantService } from "./services/geminiClient.js";

const MAX_API_BODY_BYTES = 16 * 1024;

export interface AppDependencies {
  dbClient: DatabaseClient;
  config?: AppConfig;
}

function registerRateLimiters(app: Hono, store: RateLimitStore, config: AppConfig): void {
  const routes: Array<{
    method: "use" | "post";
    path: string;
    maxRequests: number;
    keyPrefix: string;
  }> = [
    { method: "use", path: "/api/v1/air-quality/*", maxRequests: config.rateLimitMaxReads, keyPrefix: "read-aqi" },
    { method: "use", path: "/api/v1/family/*", maxRequests: config.rateLimitMaxReads, keyPrefix: "family" },
    { method: "post", path: "/api/v1/assistant", maxRequests: config.rateLimitMaxAssistant, keyPrefix: "assistant-post" },
    { method: "use", path: "/api/v1/assistant/history", maxRequests: config.rateLimitMaxReads, keyPrefix: "assistant-history" },
  ];

  for (const rule of routes) {
    const limiter = createRateLimiter({
      store,
      windowMs: config.rateLimitWindowMs,
      maxRequests: rule.maxRequests,
      keyPrefix: rule.keyPrefix,
      trustProxy: config.trustProxy,
    });
    if (rule.method === "post") {
      app.post(rule.path, limiter);
    } else {
      app.use(rule.path, limiter);
    }
  }
}

/**
 * Builds the stateless Hono API application with caching, rate limiting,
 * circuit breakers, security headers, and optional production SPA serving.
 */
export function createApp({ dbClient, config = loadConfig() }: AppDependencies): Hono {
  const app = new Hono();

  const cacheService = new SwrCacheService(new MemoryLruCache(250));
  const rateLimitStore = new MemoryRateLimitStore();
  const openMeteoBreaker = new CircuitBreaker({ name: "open-meteo", failureThreshold: 3 });
  const geminiBreaker = new CircuitBreaker({ name: "gemini-api", failureThreshold: 2 });

  const householdRepo = new SqliteHouseholdRepository(dbClient.db);
  const snapshotRepo = new SqliteAirSnapshotRepository(dbClient.db);
  const plannerRepo = new SqlitePlannerRepository(dbClient.db);
  const assistantRepo = new SqliteAssistantRepository(dbClient.db);

  const airService = new AirQualityService(
    cacheService,
    openMeteoBreaker,
    snapshotRepo,
    config.cacheAqiTtlSeconds * 1000,
    config.cacheAqiStaleSeconds * 1000
  );
  const assistantService = new AssistantService(config.geminiApiKey, geminiBreaker);

  app.use(
    "*",
    secureHeaders({
      referrerPolicy: "strict-origin-when-cross-origin",
      xFrameOptions: "DENY",
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        styleSrcAttr: ["'unsafe-inline'"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
      permissionsPolicy: {
        camera: [],
        microphone: [],
        geolocation: [],
      },
    })
  );
  app.use("*", compress());

  app.use(
    "/api/*",
    cors({
      origin: config.allowedOrigin ?? "*",
      allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      allowHeaders: ["Content-Type", "X-Household-Id", "X-Request-Id"],
    })
  );

  app.use(
    "/api/*",
    bodyLimit({
      maxSize: MAX_API_BODY_BYTES,
      onError: (c) => c.json({ error: "Payload too large (max 16 KB)" }, 413),
    })
  );

  app.use("/api/*", async (c, next) => {
    const requestId = c.req.header("x-request-id") ?? crypto.randomUUID();
    c.header("X-Request-Id", requestId);
    await next();
  });

  registerRateLimiters(app, rateLimitStore, config);

  app.route(
    "/api/v1/health",
    createHealthRoutes({
      dbClient,
      cache: cacheService,
      circuits: [openMeteoBreaker, geminiBreaker],
    })
  );
  app.route("/api/v1/air-quality", createAirQualityRoutes(airService));
  app.route("/api/v1/family", createFamilyRoutes(householdRepo, plannerRepo, airService));
  app.route(
    "/api/v1/assistant",
    createAssistantRoutes(householdRepo, plannerRepo, assistantRepo, airService, assistantService)
  );

  app.all("/api/*", (c) => {
    return c.json({ error: "Not Found", path: c.req.path }, 404);
  });

  if (config.nodeEnv === "production" && fs.existsSync(path.resolve(process.cwd(), "dist"))) {
    app.use("/*", serveStatic({ root: "./dist" }));
    app.get("/*", serveStatic({ path: "./dist/index.html" }));
  }

  app.notFound((c) => c.json({ error: "Not Found", path: c.req.path }, 404));

  app.onError((err, c) => {
    console.error("[HearthAir API Error]", err);
    return c.json({ error: "Internal Server Error" }, 500);
  });

  return app;
}
