import type { DatabaseSync } from "node:sqlite";
import type { AssistantRepository, StoredAssistantMessage } from "./types.js";

interface AssistantRow {
  id: number;
  household_id: string;
  role: "user" | "assistant";
  content: string;
  aqi_context: number | null;
  created_at: string;
}

/**
 * SQLite persistence adapter for household advisor conversation threads.
 */
export class SqliteAssistantRepository implements AssistantRepository {
  constructor(private readonly db: DatabaseSync) {}

  listRecent(householdId: string, limit = 20): StoredAssistantMessage[] {
    const rows = this.db
      .prepare(
        `SELECT id, household_id, role, content, aqi_context, created_at
         FROM assistant_messages
         WHERE household_id = ?
         ORDER BY id DESC
         LIMIT ?`
      )
      .all(householdId, limit) as unknown as AssistantRow[];

    return rows.reverse().map((r) => ({
      id: r.id,
      householdId: r.household_id,
      role: r.role,
      content: r.content,
      aqiContext: r.aqi_context,
      createdAt: r.created_at,
    }));
  }

  append(
    householdId: string,
    role: "user" | "assistant",
    content: string,
    aqiContext: number | null
  ): StoredAssistantMessage {
    const createdAt = new Date().toISOString();
    const result = this.db
      .prepare(
        `INSERT INTO assistant_messages (household_id, role, content, aqi_context, created_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(householdId, role, content, aqiContext, createdAt);

    return {
      id: Number(result.lastInsertRowid),
      householdId,
      role,
      content,
      aqiContext,
      createdAt,
    };
  }

  clear(householdId: string): void {
    this.db
      .prepare("DELETE FROM assistant_messages WHERE household_id = ?")
      .run(householdId);
  }
}
