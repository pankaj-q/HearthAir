import crypto from "node:crypto";
import { Hono } from "hono";
import { cors } from "hono/cors";
import type { DatabaseClient } from "./db/client.js";
import { createHealthRoutes } from "./routes/health.js";

export interface AppDependencies {
  dbClient: DatabaseClient;
}

export function createApp({ dbClient }: AppDependencies): Hono {
  const app = new Hono();

  app.use("/api/*", cors());

  // Attach request tracing ID for observability across load-balanced instances
  app.use("/api/*", async (c, next) => {
    const requestId = c.req.header("x-request-id") ?? crypto.randomUUID();
    c.header("X-Request-Id", requestId);
    await next();
  });

  app.route("/api/v1/health", createHealthRoutes(dbClient));

  app.notFound((c) => {
    return c.json({ error: "Not Found", path: c.req.path }, 404);
  });

  app.onError((err, c) => {
    console.error("[HearthAir API Error]", err);
    return c.json({ error: "Internal Server Error" }, 500);
  });

  return app;
}
