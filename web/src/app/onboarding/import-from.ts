// Who opened an import page: onboarding step 1 (default) or Sources / Weekly goals inside the app (?from=app).
// Decides the back link and where the import action continues.
export type ImportFrom = "onboarding" | "app";

export function importFrom(value: string | string[] | undefined): ImportFrom {
  return value === "app" ? "app" : "onboarding";
}
