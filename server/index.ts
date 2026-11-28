import { serve } from "@hono/node-server";
import { loadConfig } from "./config.js";
import { createDatabase } from "./db/client.js";
import { createApp } from "./app.js";

const config = loadConfig();
const dbClient = createDatabase(config.databasePath);
const app = createApp({ dbClient });

const server = serve(
  {
    fetch: app.fetch,
    port: config.port,
    hostname: "0.0.0.0",
  },
  (info) => {
    console.info(
      `[HearthAir API] listening on http://0.0.0.0:${info.port} (sqlite=${dbClient.journalMode})`
    );
  }
);

function shutdown(signal: string): void {
  console.info(`[HearthAir API] received ${signal}, shutting down cleanly...`);
  server.close(() => {
    dbClient.close();
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
