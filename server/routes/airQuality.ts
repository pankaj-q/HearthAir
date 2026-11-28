import crypto from "node:crypto";
import { Hono } from "hono";
import type { AirQualityService } from "../services/airQualityApi.js";

export function createAirQualityRoutes(airService: AirQualityService): Hono {
  const router = new Hono();

  router.get("/", async (c) => {
    const city = c.req.query("city");
    const latRaw = c.req.query("lat");
    const lonRaw = c.req.query("lon");
    const name = c.req.query("name");

    const lat = latRaw !== undefined ? Number(latRaw) : undefined;
    const lon = lonRaw !== undefined ? Number(lonRaw) : undefined;

    const result = await airService.getAirQuality({ city, lat, lon, name });
    const etag = `"${crypto
      .createHash("sha1")
      .update(`${result.snapshot.citySlug}:${result.snapshot.fetchedAt}:${result.snapshot.pm25}`)
      .digest("hex")
      .slice(0, 16)}"`;

    c.header("X-Cache", result.cacheStatus);
    c.header("X-Coalesced", result.coalesced ? "true" : "false");
    c.header("Cache-Control", "public, max-age=120, stale-while-revalidate=300");
    c.header("ETag", etag);

    if (c.req.header("if-none-match") === etag) {
      return c.body(null, 304);
    }

    return c.json(result.snapshot, 200);
  });

  router.get("/cities", async (c) => {
    const q = c.req.query("q") ?? "";
    const cities = await airService.searchCities(q);
    c.header("Cache-Control", "public, max-age=300");
    return c.json({ cities }, 200);
  });

  return router;
}
