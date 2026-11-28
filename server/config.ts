export interface AppConfig {
  port: number;
  nodeEnv: string;
  databasePath: string;
  cacheAqiTtlSeconds: number;
  cacheAqiStaleSeconds: number;
  rateLimitWindowMs: number;
  rateLimitMaxReads: number;
  rateLimitMaxAssistant: number;
  trustProxy: boolean;
  allowedOrigin?: string;
  geminiApiKey?: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    port: Number(env.PORT ?? 8787),
    nodeEnv: env.NODE_ENV ?? "development",
    databasePath: env.DATABASE_PATH ?? "./data/hearthair.db",
    cacheAqiTtlSeconds: Number(env.CACHE_AQI_TTL_SECONDS ?? 300),
    cacheAqiStaleSeconds: Number(env.CACHE_AQI_STALE_SECONDS ?? 3600),
    rateLimitWindowMs: Number(env.RATE_LIMIT_WINDOW_MS ?? 60_000),
    rateLimitMaxReads: Number(env.RATE_LIMIT_MAX_READS ?? 120),
    rateLimitMaxAssistant: Number(env.RATE_LIMIT_MAX_ASSISTANT ?? 20),
    trustProxy: env.TRUST_PROXY === "true",
    allowedOrigin: env.ALLOWED_ORIGIN?.trim() || undefined,
    geminiApiKey: env.GEMINI_API_KEY?.trim() || undefined,
  };
}
