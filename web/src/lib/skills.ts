// Skill identity: canonical keys, aliases and the IMPLIES graph.
// Pure module (no database, no Next.js) — unit-tested in skills.test.ts.
//
// Matching is deliberately explicit: no fuzzy matching, no embeddings. A skill name is
// normalized (trim, lowercase, collapse whitespace), mapped through a small alias table and
// stripped of a trailing version number ("Java 17" → "java"). IMPLIES says which general skill
// a more specific verified skill also covers ("PostgreSQL" → "SQL").

/** Alias table: normalized spelling → canonical key. Keys are already normalized. */
const ALIASES: Record<string, string> = {
  postgres: "postgresql",
  psql: "postgresql",
  "postgre sql": "postgresql",
  js: "javascript",
  ts: "typescript",
  k8s: "kubernetes",
  springboot: "spring boot",
  "spring-boot": "spring boot",
  mssql: "microsoft sql server",
  "ms sql": "microsoft sql server",
  "sql server": "microsoft sql server",
  "amazon web services": "aws",
  gcp: "google cloud",
  "google cloud platform": "google cloud",
  azure: "microsoft azure",
  node: "node.js",
  nodejs: "node.js",
  "node js": "node.js",
  reactjs: "react",
  "react.js": "react",
  rest: "rest api",
  restful: "rest api",
  "restful api": "rest api",
  cicd: "ci/cd",
  "ci cd": "ci/cd",
  "gitlab ci": "gitlab ci/cd",
  "github action": "github actions",
  dotnet: ".net",
};

/**
 * A verified more specific skill also covers the general one (by canonical key).
 * Kept explicit and documented — the UI explains every implication it uses.
 */
export const IMPLIES: Record<string, string[]> = {
  postgresql: ["sql"],
  mysql: ["sql"],
  mariadb: ["sql"],
  sqlite: ["sql"],
  "microsoft sql server": ["sql"],
  "oracle database": ["sql"],
  "spring boot": ["java"],
  "gitlab ci/cd": ["ci/cd"],
  "github actions": ["ci/cd"],
  jenkins: ["ci/cd"],
  "azure devops": ["ci/cd"],
  typescript: ["javascript"],
  react: ["javascript"],
  angular: ["javascript"],
  vue: ["javascript"],
  "node.js": ["javascript"],
  kubernetes: ["containers"],
  docker: ["containers"],
  aws: ["cloud computing"],
  "microsoft azure": ["cloud computing"],
  "google cloud": ["cloud computing"],
};

/** Canonical key of a skill name: trimmed, lowercased, whitespace collapsed, aliased, version-free. */
export function skillKey(name: string): string {
  const normalized = name.trim().toLowerCase().replace(/\s+/g, " ");
  if (!normalized) return "";
  const direct = ALIASES[normalized];
  if (direct) return direct;
  const withoutVersion = normalized.replace(/\s+v?\d+(?:\.\d+)*$/, "");
  if (withoutVersion !== normalized) {
    const base = ALIASES[withoutVersion] ?? withoutVersion;
    if (base) return base;
  }
  return normalized;
}

/** The key itself plus every key it implies (transitively). */
export function coveredKeys(key: string): Set<string> {
  const covered = new Set<string>();
  const queue: string[] = [key];
  while (queue.length > 0) {
    const current = queue.shift();
    if (current === undefined || covered.has(current)) continue;
    covered.add(current);
    for (const implied of IMPLIES[current] ?? []) queue.push(implied);
  }
  return covered;
}
