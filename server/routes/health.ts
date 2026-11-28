import { Hono } from "hono";
import type { HealthReadinessResponse } from "../../shared/types.js";
import type { DatabaseClient } from "../db/client.js";
import type { SwrCacheService } from "../infra/cache.js";
import type { CircuitBreaker } from "../infra/circuitBreaker.js";

export interface HealthDependencies {
  dbClient: DatabaseClient;
  cache?: SwrCacheService;
  circuits?: CircuitBreaker[];
}

export function createHealthRoutes({
  dbClient,
  cache,
  circuits = [],
}: HealthDependencies): Hono {
  const health = new Hono();

  /**
   * Liveness probe for load balancers / process supervisors.
   */
  health.get("/live", (c) => {
    return c.json({ status: "alive", timestamp: new Date().toISOString() }, 200);
  });

  /**
   * Readiness probe verifying database connectivity, cache stats, and circuit breaker states.
   */
  health.get("/ready", (c) => {
    let dbOk = false;
    try {
      dbOk = dbClient.ping();
    } catch {
      dbOk = false;
    }

    const cacheStats = cache?.getStats() ?? {
      size: 0,
      maxEntries: 0,
      hits: 0,
      staleHits: 0,
      misses: 0,
      coalescedRequests: 0,
    };

    const payload: HealthReadinessResponse = {
      status: dbOk ? "ready" : "degraded",
      version: "0.2.0",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      dependencies: {
        database: {
          ok: dbOk,
          journalMode: dbClient.journalMode,
        },
        cache: {
          entries: cacheStats.size,
          hits: cacheStats.hits,
          staleHits: cacheStats.staleHits,
          misses: cacheStats.misses,
          coalescedRequests: cacheStats.coalescedRequests,
        },
        circuits: circuits.map((cb) => {
          const s = cb.snapshot();
          return {
            name: s.name,
            state: s.state,
            consecutiveFailures: s.consecutiveFailures,
          };
        }),
      },
    };

    return c.json(payload, dbOk ? 200 : 503);
  });

  return health;
}
