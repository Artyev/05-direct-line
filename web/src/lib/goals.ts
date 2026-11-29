// Storage and loading for weekly goals (logic lives in weekly-goals.ts).
// A suggestion is only computed, never written while rendering; a row is stored the moment the person
// accepts, skips or finishes a goal. Reads used while rendering are async and call connection() first.
import { connection } from "next/server";
import { getDb } from "./db";
import { analyzeGaps } from "./gaps";
import { searchJobs } from "./jobs";
import { listProjects, type Profile } from "./profile";
import {
  parseGoal,
  proposeGoals,
  weekStartOf,
  type GoalStatus,
  type StoredGoal,
  type WeeklyGoal,
} from "./weekly-goals";

type GoalRow = { payload_json: string; status: string; week_start: string; updated_at: string };

const asStatus = (value: string): GoalStatus =>
  value === "accepted" || value === "done" || value === "skipped" ? value : "suggested";

function toStored(rows: GoalRow[]): StoredGoal[] {
  return rows.flatMap((row) => {
    const goal = parseGoal(row.payload_json);
    return goal ? [{ goal, status: asStatus(row.status), weekStart: row.week_start, updatedAt: row.updated_at }] : [];
  });
}

const SELECT = "SELECT payload_json, status, week_start, updated_at FROM weekly_goals";

/** Goals stored for one week (YYYY-MM-DD Monday). */
export async function listGoalsForWeek(weekStart: string): Promise<StoredGoal[]> {
  await connection();
  const rows = getDb().prepare(`${SELECT} WHERE week_start = ? ORDER BY kind`).all(weekStart) as unknown as GoalRow[];
  return toStored(rows);
}

/** Goals of earlier weeks, newest week first. */
export async function listPastGoals(weekStart: string): Promise<StoredGoal[]> {
  await connection();
  const rows = getDb()
    .prepare(`${SELECT} WHERE week_start < ? ORDER BY week_start DESC, kind`)
    .all(weekStart) as unknown as GoalRow[];
  return toStored(rows);
}

/**
 * Inserts the goal with a status, or updates the status of an existing row (the payload is kept as first stored).
 * Also the helper for demo seeds: insertGoal(goal, "done", "2026-11-16").
 */
export function insertGoal(goal: WeeklyGoal, status: GoalStatus, weekStart: string, at = new Date().toISOString()): void {
  getDb()
    .prepare(
      `INSERT INTO weekly_goals (id, week_start, kind, title, payload_json, status, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at`,
    )
    .run(goal.id, weekStart, goal.kind, goal.title, JSON.stringify(goal), status, at);
}

/** Changes the status of a stored goal; false when there is no such row. */
export function setGoalStatus(id: string, status: GoalStatus): boolean {
  const result = getDb()
    .prepare("UPDATE weekly_goals SET status = ?, updated_at = ? WHERE id = ?")
    .run(status, new Date().toISOString(), id);
  return Number(result.changes) > 0;
}

export type GoalSuggestions = { weekStart: string; goals: WeeklyGoal[]; totalJobs: number; projectCount: number };

/** This week's suggestions from the same search and gap analysis the Skill gaps page uses. */
export async function suggestGoals(profile: Profile, now?: Date): Promise<GoalSuggestions> {
  await connection();
  const weekStart = weekStartOf(now ?? new Date());
  const search = await searchJobs(profile);
  const gaps = analyzeGaps(search.gapOffers, profile);
  const projects = await listProjects();
  return {
    weekStart,
    goals: proposeGoals(gaps, projects, profile.skills, weekStart, search.items.length),
    totalJobs: search.items.length,
    projectCount: projects.length,
  };
}
