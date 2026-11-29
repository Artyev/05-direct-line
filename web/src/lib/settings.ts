// Small key/value settings for the single local user (`settings` table).
// Reads used while rendering are async and call connection() first (Cache Components);
// writes are synchronous and are called from Server Actions or a demo seed.
//
// Write helper for a demo seed:  setSetting(key: SettingKey, value: string): void
// Keys: email_connected ("1" = the SIMULATED demo inbox is connected), email_synced_at (ISO time of the last sync),
// email_sync_count (number of syncs = simulated weeks), cohort_opt_in ("1" = share outcomes, SIMULATED cohort),
// search_enabled ("0" = daily search off; default on), search_time ("HH:MM", local time; default 20:00).
// resetProfile() in lib/profile.ts deletes all of them.
import { connection } from "next/server";
import { getDb } from "./db";

export const SETTING_KEYS = [
  "email_connected",
  "email_synced_at",
  "email_sync_count",
  "cohort_opt_in",
  "search_enabled",
  "search_time",
] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];

export type Settings = Partial<Record<SettingKey, string>>;

export function getSetting(key: SettingKey): string | null {
  const row = getDb().prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export function setSetting(key: SettingKey, value: string): void {
  getDb()
    .prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(key, value);
}

export function deleteSetting(key: SettingKey): void {
  getDb().prepare("DELETE FROM settings WHERE key = ?").run(key);
}

/** All known settings, for rendering. Unknown keys in the table are ignored. */
export async function readSettings(): Promise<Settings> {
  await connection();
  const rows = getDb().prepare("SELECT key, value FROM settings").all() as unknown as { key: string; value: string }[];
  const settings: Settings = {};
  for (const row of rows) {
    if ((SETTING_KEYS as readonly string[]).includes(row.key)) settings[row.key as SettingKey] = row.value;
  }
  return settings;
}
