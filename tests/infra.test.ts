import { describe, expect, it, vi } from "vitest";
import { MemoryLruCache, SwrCacheService } from "../server/infra/cache.js";
import { CircuitBreaker } from "../server/infra/circuitBreaker.js";
import { MemoryRateLimitStore } from "../server/infra/rateLimiter.js";

describe("System Design Infrastructure", () => {
  it("coalesces concurrent cache misses into a single upstream fetch (singleflight)", async () => {
    const cache = new SwrCacheService(new MemoryLruCache(20));
    let fetchCount = 0;

    const loader = async () => {
      fetchCount += 1;
      await new Promise((r) => setTimeout(r, 20));
      return { pm25: 120 };
    };

    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        cache.getOrLoad("aqi:delhi", loader, { ttlMs: 5000, staleMs: 10000 })
      )
    );

    expect(fetchCount).toBe(1);
    expect(results.every((r) => r.value.pm25 === 120)).toBe(true);
    expect(cache.getStats().coalescedRequests).toBe(9);
  });

  it("serves stale cache immediately while refreshing in background (SWR)", async () => {
    vi.useFakeTimers();
    try {
      const cache = new SwrCacheService(new MemoryLruCache(20));
      let version = 1;
      const loader = async () => ({ version });

      const first = await cache.getOrLoad("swr:key", loader, { ttlMs: 1000, staleMs: 5000 });
      expect(first.status).toBe("MISS");
      expect(first.value.version).toBe(1);

      // Advance past fresh TTL but inside stale window
      vi.advanceTimersByTime(1500);
      version = 2;

      const stale = await cache.getOrLoad("swr:key", loader, { ttlMs: 1000, staleMs: 5000 });
      expect(stale.status).toBe("STALE");
      expect(stale.value.version).toBe(1);

      // Flush background microtasks so refreshed value is now fresh
      await vi.runAllTimersAsync();
      const refreshed = await cache.getOrLoad("swr:key", loader, { ttlMs: 1000, staleMs: 5000 });
      expect(refreshed.status).toBe("HIT");
      expect(refreshed.value.version).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("evicts least recently used entries when maxEntries is exceeded", () => {
    const lru = new MemoryLruCache(10);
    for (let i = 0; i < 12; i += 1) {
      lru.set(`k:${i}`, {
        value: i,
        freshUntil: Date.now() + 10_000,
        staleUntil: Date.now() + 20_000,
      });
    }

    expect(lru.stats().size).toBe(10);
    expect(lru.get("k:0")).toBeUndefined();
    expect(lru.get("k:1")).toBeUndefined();
    expect(lru.get("k:11")?.value).toBe(11);
  });

  it("enforces sliding-window rate limits with accurate remaining counts", () => {
    const store = new MemoryRateLimitStore();
    const d1 = store.consume("assistant:hh-1", 2, 60_000);
    const d2 = store.consume("assistant:hh-1", 2, 60_000);
    const d3 = store.consume("assistant:hh-1", 2, 60_000);

    expect(d1.allowed).toBe(true);
    expect(d1.remaining).toBe(1);
    expect(d2.allowed).toBe(true);
    expect(d2.remaining).toBe(0);
    expect(d3.allowed).toBe(false);
    expect(d3.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });

  it("bounds rate-limit bucket memory under unique-key floods", () => {
    const store = new MemoryRateLimitStore(100);
    for (let i = 0; i < 150; i += 1) {
      const d = store.consume(`flood:${i}`, 5, 60_000);
      expect(d.allowed).toBe(true);
    }
    // Original oldest keys were evicted cleanly without crashing or unbounded growth
    const afterEvict = store.consume("flood:0", 5, 60_000);
    expect(afterEvict.remaining).toBe(4);
  });

  it("trips circuit breaker after threshold failures and recovers on half-open success", async () => {
    vi.useFakeTimers();
    try {
      const cb = new CircuitBreaker({
        name: "upstream",
        failureThreshold: 2,
        resetTimeoutMs: 1000,
      });

      await expect(cb.execute(async () => Promise.reject(new Error("boom1")))).rejects.toThrow();
      await expect(cb.execute(async () => Promise.reject(new Error("boom2")))).rejects.toThrow();
      expect(cb.snapshot().state).toBe("OPEN");

      await expect(cb.execute(async () => "blocked")).rejects.toThrow(/OPEN/);

      vi.advanceTimersByTime(1100);
      const recovered = await cb.execute(async () => "ok");
      expect(recovered).toBe("ok");
      expect(cb.snapshot().state).toBe("CLOSED");
    } finally {
      vi.useRealTimers();
    }
  });
});
