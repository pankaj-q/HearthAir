# HearthAir System Design Blueprint

## Target Capacity
Designed for **~1,000 active households** on a single Node 24 instance today, with clean interface boundaries for horizontal scaling tomorrow.

## Core Pillars

1. **Caching & Singleflight Request Coalescing**
   - City AQI snapshots are cached behind a `CacheStore` interface (in-memory LRU + TTL today; Redis-swappable).
   - **Singleflight deduplication** ensures concurrent requests for the same city trigger only one upstream Open-Meteo call.
   - **Stale-While-Revalidate (SWR)** preserves uptime when upstream weather/AQI providers experience latency spikes.

2. **Rate Limiting & Circuit Breaking**
   - Sliding-window rate limiter middleware (`RateLimitStore` interface) protects compute/AI endpoints (`/api/v1/assistant`) and read endpoints with standard `X-RateLimit-*` and `429 Retry-After` headers.
   - Circuit breaker falls back gracefully to cached/preset data on repeated upstream failures.

3. **Database Design (`server/db/schema.sql`)**
   - Normalized relational schema (`households`, `air_snapshots`, `routine_logs`, `hack_adoptions`, `assistant_messages`) with foreign keys and composite indexes.
   - Local execution uses Node 24's built-in `node:sqlite` (`WAL` mode + `NORMAL` sync + `busy_timeout = 5000`) behind typed repository interfaces, ready to swap to PostgreSQL.

4. **Load Balancing & Statelessness**
   - Zero server-sticky sessions; households are identified by stateless `X-Household-Id` headers.
   - Exposes `/api/v1/health/live` and `/api/v1/health/ready` probes for reverse proxies and container orchestrators.
