export type CacheHitStatus = "HIT" | "STALE" | "MISS";

export interface CacheEntry<T> {
  value: T;
  freshUntil: number;
  staleUntil: number;
}

export interface CacheStats {
  size: number;
  maxEntries: number;
  hits: number;
  staleHits: number;
  misses: number;
  coalescedRequests: number;
}

/**
 * Storage contract for cached values (in-memory LRU today, Redis-compatible tomorrow).
 */
export interface CacheStore {
  get<T>(key: string): CacheEntry<T> | undefined;
  set<T>(key: string, entry: CacheEntry<T>): void;
  delete(key: string): void;
  stats(): Pick<CacheStats, "size" | "maxEntries">;
}

/**
 * Bounded LRU cache using Map insertion-order tracking.
 */
export class MemoryLruCache implements CacheStore {
  private readonly store = new Map<string, CacheEntry<unknown>>();
  private readonly maxEntries: number;

  constructor(maxEntries = 250) {
    this.maxEntries = Math.max(10, maxEntries);
  }

  get<T>(key: string): CacheEntry<T> | undefined {
    const entry = this.store.get(key) as CacheEntry<T> | undefined;
    if (!entry) return undefined;

    if (Date.now() > entry.staleUntil) {
      this.store.delete(key);
      return undefined;
    }

    // Refresh LRU recency
    this.store.delete(key);
    this.store.set(key, entry);
    return entry;
  }

  set<T>(key: string, entry: CacheEntry<T>): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, entry);
  }

  delete(key: string): void {
    this.store.delete(key);
  }

  stats(): Pick<CacheStats, "size" | "maxEntries"> {
    return {
      size: this.store.size,
      maxEntries: this.maxEntries,
    };
  }
}

export interface LoadResult<T> {
  value: T;
  status: CacheHitStatus;
  coalesced: boolean;
}

/**
 * Coordinates TTL + Stale-While-Revalidate caching with singleflight request coalescing
 * so concurrent callers for the same city trigger only one upstream fetch.
 */
export class SwrCacheService {
  private readonly inflight = new Map<string, Promise<unknown>>();
  private hits = 0;
  private staleHits = 0;
  private misses = 0;
  private coalescedRequests = 0;

  constructor(private readonly store: CacheStore) {}

  async getOrLoad<T>(
    key: string,
    loader: () => Promise<T>,
    options: { ttlMs: number; staleMs: number }
  ): Promise<LoadResult<T>> {
    const now = Date.now();
    const cached = this.store.get<T>(key);

    if (cached && now <= cached.freshUntil) {
      this.hits += 1;
      return { value: cached.value, status: "HIT", coalesced: false };
    }

    if (cached && now <= cached.staleUntil) {
      this.staleHits += 1;
      // Trigger background refresh without blocking current caller
      void this.runCoalesced(key, loader, options).catch(() => undefined);
      return { value: cached.value, status: "STALE", coalesced: false };
    }

    this.misses += 1;
    const { value, coalesced } = await this.runCoalesced(key, loader, options);
    return { value, status: "MISS", coalesced };
  }

  private async runCoalesced<T>(
    key: string,
    loader: () => Promise<T>,
    options: { ttlMs: number; staleMs: number }
  ): Promise<{ value: T; coalesced: boolean }> {
    const existing = this.inflight.get(key) as Promise<T> | undefined;
    if (existing) {
      this.coalescedRequests += 1;
      const value = await existing;
      return { value, coalesced: true };
    }

    const promise = (async () => {
      const value = await loader();
      const now = Date.now();
      this.store.set(key, {
        value,
        freshUntil: now + options.ttlMs,
        staleUntil: now + options.ttlMs + options.staleMs,
      });
      return value;
    })();

    this.inflight.set(key, promise);
    try {
      const value = await promise;
      return { value, coalesced: false };
    } finally {
      this.inflight.delete(key);
    }
  }

  getStats(): CacheStats {
    const base = this.store.stats();
    return {
      ...base,
      hits: this.hits,
      staleHits: this.staleHits,
      misses: this.misses,
      coalescedRequests: this.coalescedRequests,
    };
  }
}
