import type { DatabaseSync } from "node:sqlite";
import type { PlannerRepository } from "./types.js";

/**
 * SQLite persistence adapter for daily routine check-ins and indoor hack adoptions.
 */
export class SqlitePlannerRepository implements PlannerRepository {
  constructor(private readonly db: DatabaseSync) {}

  getCompletedRoutineIds(householdId: string, logDate: string): string[] {
    const rows = this.db
      .prepare(
        `SELECT routine_id FROM routine_logs
         WHERE household_id = ? AND log_date = ? AND completed = 1`
      )
      .all(householdId, logDate) as Array<{ routine_id: string }>;

    return rows.map((r) => r.routine_id);
  }

  toggleRoutineLog(householdId: string, routineId: string, logDate: string): boolean {
    const now = new Date().toISOString();
    const row = this.db
      .prepare(
        `INSERT INTO routine_logs (household_id, routine_id, log_date, completed, completed_at)
         VALUES (?, ?, ?, 1, ?)
         ON CONFLICT(household_id, routine_id, log_date) DO UPDATE SET
           completed = CASE WHEN routine_logs.completed = 1 THEN 0 ELSE 1 END,
           completed_at = excluded.completed_at
         RETURNING completed`
      )
      .get(householdId, routineId, logDate, now) as { completed: number } | undefined;

    return row?.completed === 1;
  }

  getWeeklyCompletionCount(householdId: string, sinceDate: string): number {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) AS total FROM routine_logs
         WHERE household_id = ? AND log_date >= ? AND completed = 1`
      )
      .get(householdId, sinceDate) as { total?: number } | undefined;
    return row?.total ?? 0;
  }

  getActiveHackIds(householdId: string): string[] {
    const rows = this.db
      .prepare(
        `SELECT hack_id FROM hack_adoptions
         WHERE household_id = ? AND status = 'active'`
      )
      .all(householdId) as Array<{ hack_id: string }>;
    return rows.map((r) => r.hack_id);
  }

  toggleHackAdoption(householdId: string, hackId: string): boolean {
    const now = new Date().toISOString();
    const row = this.db
      .prepare(
        `INSERT INTO hack_adoptions (household_id, hack_id, status, adopted_at)
         VALUES (?, ?, 'active', ?)
         ON CONFLICT(household_id, hack_id) DO UPDATE SET
           status = CASE WHEN hack_adoptions.status = 'active' THEN 'inactive' ELSE 'active' END,
           adopted_at = excluded.adopted_at
         RETURNING status`
      )
      .get(householdId, hackId, now) as { status: string } | undefined;

    return row?.status === "active";
  }
}
