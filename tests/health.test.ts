import { describe, expect, it, afterAll } from "vitest";
import { createDatabase } from "../server/db/client.js";
import { createApp } from "../server/app.js";

describe("HearthAir Boilerplate API", () => {
  const dbClient = createDatabase(":memory:");
  const app = createApp({ dbClient });

  afterAll(() => {
    dbClient.close();
  });

  it("responds to /api/v1/health/live with 200", async () => {
    const res = await app.request("/api/v1/health/live");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string };
    expect(body.status).toBe("alive");
  });

  it("responds to /api/v1/health/ready with database health and X-Request-Id", async () => {
    const res = await app.request("/api/v1/health/ready");
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Request-Id")).toBeTruthy();

    const body = (await res.json()) as {
      status: string;
      dependencies: { database: { ok: boolean } };
    };
    expect(body.status).toBe("ready");
    expect(body.dependencies.database.ok).toBe(true);
  });
});
