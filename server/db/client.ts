import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import type * as NodeSqlite from "node:sqlite";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";

// Load node:sqlite via createRequire so Vitest's Vite 5 SSR resolver does not strip the node: prefix.
const require = createRequire(import.meta.url);
const { DatabaseSync } = require("node:sqlite") as typeof NodeSqlite;

export interface DatabaseClient {
  db: DatabaseSyncType;
  journalMode: string;
  ping: () => boolean;
  close: () => void;
}

/**
 * Opens a SQLite database with WAL mode and busy_timeout tuned for
 * concurrent single-node web traffic (~1,000+ households).
 */
export function createDatabase(databasePath: string): DatabaseClient {
  if (databasePath !== ":memory:") {
    const dir = path.dirname(databasePath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(databasePath);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");
  db.exec("PRAGMA temp_store = MEMORY;");
  db.exec("PRAGMA cache_size = -8000;");

  let journalMode = "memory";
  if (databasePath !== ":memory:") {
    const modeRow = db.prepare("PRAGMA journal_mode = WAL;").get() as
      | { journal_mode?: string }
      | undefined;
    journalMode = modeRow?.journal_mode ?? "wal";
    db.exec("PRAGMA synchronous = NORMAL;");
  }

  const schemaPath = path.resolve(process.cwd(), "server/db/schema.sql");
  const schemaSql = fs.readFileSync(schemaPath, "utf8");
  db.exec(schemaSql);

  return {
    db,
    journalMode,
    ping: () => {
      const row = db.prepare("SELECT 1 AS ok").get() as { ok?: number } | undefined;
      return row?.ok === 1;
    },
    close: () => {
      db.close();
    },
  };
}
