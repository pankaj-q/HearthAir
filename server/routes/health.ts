import { Hono } from "hono";
import type { DatabaseClient } from "../db/client.js";
import type { HealthReadinessResponse } from "../../shared/types.js";

export function createHealthRoutes(dbClient: DatabaseClient): Hono {
  const health = new Hono();

  /**
   * Liveness probe for load balancers / process supervisors.
   */
  health.get("/live", (c) => {
    return c.json({ status: "alive", timestamp: new Date().toISOString() }, 200);
  });

  /**
   * Readiness probe verifying database connectivity before receiving traffic.
   */
  health.get("/ready", (c) => {
    let dbOk = false;
    try {
      dbOk = dbClient.ping();
    } catch {
      dbOk = false;
    }

    const payload: HealthReadinessResponse = {
      status: dbOk ? "ready" : "degraded",
      version: "0.1.0",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      dependencies: {
        database: {
          ok: dbOk,
          journalMode: dbClient.journalMode,
        },
      },
    };

    return c.json(payload, dbOk ? 200 : 503);
  });

  return health;
}
