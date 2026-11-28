import { getConnInfo } from "@hono/node-server/conninfo";
import type { MiddlewareHandler } from "hono";

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetEpochSeconds: number;
  retryAfterSeconds: number;
}

/**
 * Abstract quota store (in-memory for single node, swappable with Redis atomic INCR/EXPIRE).
 */
export interface RateLimitStore {
  consume(key: string, limit: number, windowMs: number): RateLimitDecision;
}

interface WindowBucket {
  count: number;
  resetAt: number;
}

export class MemoryRateLimitStore implements RateLimitStore {
  private readonly buckets = new Map<string, WindowBucket>();
  private readonly maxBuckets: number;
  private opsSincePrune = 0;

  constructor(maxBuckets = 10_000) {
    this.maxBuckets = Math.max(100, maxBuckets);
  }

  consume(key: string, limit: number, windowMs: number): RateLimitDecision {
    const now = Date.now();
    this.opsSincePrune += 1;
    if (this.opsSincePrune >= 200) {
      this.pruneExpired(now);
      this.opsSincePrune = 0;
    }

    let bucket = this.buckets.get(key);
    if (!bucket || now >= bucket.resetAt) {
      if (!bucket && this.buckets.size >= this.maxBuckets) {
        const oldestKey = this.buckets.keys().next().value;
        if (oldestKey !== undefined) {
          this.buckets.delete(oldestKey);
        }
      }
      bucket = { count: 0, resetAt: now + windowMs };
      this.buckets.set(key, bucket);
    }

    bucket.count += 1;
    const allowed = bucket.count <= limit;
    const remaining = Math.max(0, limit - bucket.count);
    const resetEpochSeconds = Math.ceil(bucket.resetAt / 1000);
    const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));

    return {
      allowed,
      limit,
      remaining,
      resetEpochSeconds,
      retryAfterSeconds,
    };
  }

  private pruneExpired(now: number): void {
    for (const [key, bucket] of this.buckets.entries()) {
      if (now >= bucket.resetAt) {
        this.buckets.delete(key);
      }
    }
  }
}

export interface RateLimiterOptions {
  store: RateLimitStore;
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  trustProxy?: boolean;
}

function resolveClientIdentifier(
  c: Parameters<MiddlewareHandler>[0],
  trustProxy: boolean
): string {
  if (trustProxy) {
    const forwardedFor = c.req.header("x-forwarded-for")?.split(",")[0]?.trim();
    const realIp = c.req.header("x-real-ip")?.trim();
    if (forwardedFor || realIp) {
      return forwardedFor || realIp || "proxy-client";
    }
  }

  // Prefer genuine TCP peer address so callers cannot bypass quotas by rotating headers
  try {
    const conn = getConnInfo(c);
    if (conn.remote.address) {
      return conn.remote.address;
    }
  } catch {
    // Expected in in-memory unit tests using app.request() without a Node socket
  }

  const householdId = c.req.header("x-household-id")?.trim();
  return householdId || "local-client";
}

/**
 * Hono rate-limiting middleware emitting standard X-RateLimit-* and Retry-After headers.
 */
export function createRateLimiter(options: RateLimiterOptions): MiddlewareHandler {
  const trustProxy = Boolean(options.trustProxy);

  return async (c, next) => {
    const clientKey = `${options.keyPrefix}:${resolveClientIdentifier(c, trustProxy)}`;
    const decision = options.store.consume(
      clientKey,
      options.maxRequests,
      options.windowMs
    );

    c.header("X-RateLimit-Limit", String(decision.limit));
    c.header("X-RateLimit-Remaining", String(decision.remaining));
    c.header("X-RateLimit-Reset", String(decision.resetEpochSeconds));

    if (!decision.allowed) {
      c.header("Retry-After", String(decision.retryAfterSeconds));
      return c.json(
        {
          error: "Too many requests. Please slow down and try again shortly.",
          retryAfterSeconds: decision.retryAfterSeconds,
        },
        429
      );
    }

    await next();
  };
}
