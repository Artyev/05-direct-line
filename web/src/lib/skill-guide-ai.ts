// AI fallback for skills without a curated guide: one LLM call, cached in the `skill_guides` table.
// Server-only (reads SQLite and the Perun key). Any failure returns null — the page then shows no
// guide instead of an error. Called only for the selected gap, never for the whole table.
import { connection } from "next/server";
import { getDb } from "./db";
import { chatJson } from "./llm";
import type { SkillDifficulty, SkillGuide } from "./skill-guide";

const DIFFICULTIES: readonly SkillDifficulty[] = ["Beginner", "Intermediate", "Advanced"];

const SYSTEM = [
  "You help an IT junior in Slovakia pick one small project to learn a skill that employers ask for.",
  'Answer with JSON only: {"blurb": string, "difficulty": "Beginner"|"Intermediate"|"Advanced", "starter": string}.',
  "blurb: at most 90 characters, why employers ask for this skill.",
  "starter: at most 140 characters, ONE concrete mini-project the candidate can finish in a weekend.",
].join(" ");

type GuideRow = { blurb: string; difficulty: string; starter: string };

function asDifficulty(value: unknown): SkillDifficulty | null {
  if (typeof value !== "string") return null;
  return DIFFICULTIES.find((difficulty) => difficulty === value) ?? null;
}

/** Defensive: the model may ignore the length hints, so accept a little slack and reject the rest. */
function validate(value: unknown): SkillGuide | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  const blurb = typeof raw.blurb === "string" ? raw.blurb.trim() : "";
  const starter = typeof raw.starter === "string" ? raw.starter.trim() : "";
  const difficulty = asDifficulty(raw.difficulty);
  if (!blurb || blurb.length > 130) return null;
  if (!starter || starter.length > 190) return null;
  if (!difficulty) return null;
  return { blurb, difficulty, starter };
}

function readCached(key: string): SkillGuide | null {
  const row = getDb()
    .prepare("SELECT blurb, difficulty, starter FROM skill_guides WHERE skill_key = ?")
    .get(key) as GuideRow | undefined;
  if (!row) return null;
  const difficulty = asDifficulty(row.difficulty);
  if (!row.blurb.trim() || !row.starter.trim() || !difficulty) return null;
  return { blurb: row.blurb, difficulty, starter: row.starter };
}

/**
 * Returns the cached AI guide for `key`, generating it once when missing.
 * Null means "no guide available" (LLM not configured, unreachable, or an unusable answer).
 */
export async function getOrCreateGuide(key: string, name: string): Promise<SkillGuide | null> {
  await connection();
  const cached = readCached(key);
  if (cached) return cached;

  const result = await chatJson(
    SYSTEM,
    `Skill: ${name} (key: ${key}). Return the JSON object.`,
    validate,
    { timeoutMs: 15_000 },
  );
  if (!result.ok) return null;

  getDb()
    .prepare(
      `INSERT INTO skill_guides (skill_key, blurb, difficulty, starter) VALUES (?, ?, ?, ?)
       ON CONFLICT(skill_key) DO UPDATE SET
         blurb = excluded.blurb, difficulty = excluded.difficulty, starter = excluded.starter`,
    )
    .run(key, result.value.blurb, result.value.difficulty, result.value.starter);
  return result.value;
}
