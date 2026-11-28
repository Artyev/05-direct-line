// Deterministic file → skill rules for Git repositories and AI sessions.
// Pure module (no I/O, no Next.js) — unit-tested in git-signals.test.ts.
// A file proves that a technology is PRESENT, not who wrote it: every signal has actor "unclear".
import type { Signal } from "./types";

type Rule = {
  /** Matches the file path (lowercased, forward slashes). */
  path: RegExp;
  /** Optional matcher on the file content; the matched line becomes the evidence. */
  content?: RegExp;
  skill: string;
};

/** One data-driven table: the order matters only for readability. */
const RULES: Rule[] = [
  { path: /(^|\/)pom\.xml$/, content: /spring-boot-starter/i, skill: "Spring Boot" },
  { path: /(^|\/)pom\.xml$/, content: /<artifactId>\s*junit/i, skill: "JUnit" },
  { path: /(^|\/)pom\.xml$/, content: /postgresql/i, skill: "PostgreSQL" },
  { path: /(^|\/)pom\.xml$/, content: /<java\.version>\s*\d+/i, skill: "Java" },
  { path: /(^|\/)build\.gradle(\.kts)?$/, content: /spring-boot/i, skill: "Spring Boot" },
  { path: /(^|\/)build\.gradle(\.kts)?$/, content: /junit/i, skill: "JUnit" },
  { path: /(^|\/)build\.gradle(\.kts)?$/, content: /postgresql/i, skill: "PostgreSQL" },
  { path: /(^|\/)build\.gradle(\.kts)?$/, content: /kotlin/i, skill: "Kotlin" },
  { path: /(^|\/)package\.json$/, content: /"react"\s*:/i, skill: "React" },
  { path: /(^|\/)package\.json$/, content: /"next"\s*:/i, skill: "Next.js" },
  { path: /(^|\/)package\.json$/, content: /"typescript"\s*:/i, skill: "TypeScript" },
  { path: /(^|\/)package\.json$/, content: /"express"\s*:/i, skill: "Express" },
  { path: /(^|\/)package\.json$/, content: /"jest"\s*:/i, skill: "Jest" },
  { path: /(^|\/)package\.json$/, content: /"vitest"\s*:/i, skill: "Vitest" },
  { path: /(^|\/)requirements\.txt$/, content: /django/i, skill: "Django" },
  { path: /(^|\/)requirements\.txt$/, content: /flask/i, skill: "Flask" },
  { path: /(^|\/)requirements\.txt$/, content: /fastapi/i, skill: "FastAPI" },
  { path: /(^|\/)requirements\.txt$/, content: /pandas/i, skill: "Pandas" },
  { path: /(^|\/)requirements\.txt$/, content: /pytest/i, skill: "pytest" },
  { path: /(^|\/)pyproject\.toml$/, content: /django/i, skill: "Django" },
  { path: /(^|\/)pyproject\.toml$/, content: /fastapi/i, skill: "FastAPI" },
  { path: /(^|\/)pyproject\.toml$/, content: /pytest/i, skill: "pytest" },
  { path: /(^|\/)dockerfile(\.[\w-]+)?$/i, skill: "Docker" },
  { path: /(^|\/)docker-compose\.ya?ml$/i, skill: "Docker Compose" },
  { path: /(^|\/)\.github\/workflows\/.+\.ya?ml$/i, skill: "CI/CD" },
  { path: /(^|\/)\.github\/workflows\/.+\.ya?ml$/i, skill: "GitHub Actions" },
  { path: /(^|\/)\.gitlab-ci\.ya?ml$/i, skill: "GitLab CI/CD" },
  { path: /\.sql$/i, skill: "SQL" },
  { path: /(^|\/)(migrations?|db\/migrate)\//i, skill: "SQL" },
  { path: /(^|\/)go\.mod$/, skill: "Go" },
  { path: /(^|\/)cargo\.toml$/, skill: "Rust" },
  { path: /\.tf$/i, skill: "Terraform" },
  { path: /(^|\/)(k8s|kubernetes|helm)\/.+\.ya?ml$/i, content: /kind:\s*Deployment/i, skill: "Kubernetes" },
];

const FALLBACK_EVIDENCE = (path: string) => `File present: ${path}`;

/** First non-empty line of the file that matches, trimmed to 240 characters. */
function matchingLine(content: string, pattern: RegExp): string | null {
  for (const line of content.split(/\r?\n/)) {
    if (pattern.test(line)) {
      const trimmed = line.trim();
      if (trimmed) return trimmed.slice(0, 240);
    }
  }
  return null;
}

/** Maps a list of files to deterministic skill signals (deduplicated by skill, first evidence wins). */
export function signalsFromFiles(files: { path: string; content: string }[]): Signal[] {
  const seen = new Map<string, Signal>();
  for (const file of files) {
    const path = file.path.replace(/\\/g, "/").replace(/^\.\//, "");
    for (const rule of RULES) {
      if (!rule.path.test(path)) continue;
      const evidence = rule.content ? matchingLine(file.content, rule.content) : null;
      if (rule.content && !evidence) continue;
      const key = rule.skill.toLowerCase();
      if (seen.has(key)) continue;
      seen.set(key, {
        skill: rule.skill,
        evidence: evidence ?? FALLBACK_EVIDENCE(path),
        file: path,
        actor: "unclear",
      });
    }
  }
  return [...seen.values()];
}

/** Rules that apply to a single file name (used for AI tool actions such as "Write src/Dockerfile"). */
export function signalsForFileName(path: string): Signal[] {
  return signalsFromFiles([{ path, content: "" }]).filter((signal) => signal.evidence.startsWith("File present:"));
}

/** Files worth downloading or reading: manifests, CI, containers, SQL, IaC. */
export function isInterestingFile(path: string): boolean {
  return RULES.some((rule) => rule.path.test(path));
}

