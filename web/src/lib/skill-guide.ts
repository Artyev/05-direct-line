// Curated learning guide for the skills that juniors most often miss in Slovak IT offers.
// Pure module (no database, no Next.js) — unit-tested in skill-guide.test.ts.
// Keys are canonical skill keys (see skills.ts); anything not listed here falls back to
// the AI guide in skill-guide-ai.ts, which the UI labels as AI-generated.

export type SkillDifficulty = "Beginner" | "Intermediate" | "Advanced";

export type SkillGuide = {
  /** One sentence: why employers ask for it. */
  blurb: string;
  difficulty: SkillDifficulty;
  /** ONE concrete mini-project the candidate can finish in a weekend. */
  starter: string;
};

export const SKILL_GUIDE: Record<string, SkillGuide> = {
  docker: {
    blurb: "Teams ship services in containers, so juniors are expected to build and run images.",
    difficulty: "Beginner",
    starter: "Build an image for a Java API and run it with PostgreSQL using Docker Compose.",
  },
  kubernetes: {
    blurb: "Once services multiply, someone has to deploy and scale them on a cluster.",
    difficulty: "Advanced",
    starter: "Deploy a two-service app to a local kind cluster with a Deployment and a Service.",
  },
  "ci/cd": {
    blurb: "Every merge should build and test itself; pipelines are the team's safety net.",
    difficulty: "Intermediate",
    starter: "Add a GitHub Actions workflow that builds and tests your Spring Boot project on every push.",
  },
  sql: {
    blurb: "Almost every IT job touches data, and SQL is how you ask questions of it.",
    difficulty: "Beginner",
    starter: "Write ten queries over a small shop schema: joins, GROUP BY and one window function.",
  },
  postgresql: {
    blurb: "The default open-source database in Slovak backend teams.",
    difficulty: "Intermediate",
    starter: "Model a booking schema in PostgreSQL and add an index that speeds up a slow query.",
  },
  python: {
    blurb: "The fastest way to script, test APIs and touch data.",
    difficulty: "Beginner",
    starter: "Write a script that downloads a CSV, cleans it with pandas and prints a summary.",
  },
  javascript: {
    blurb: "The language of every browser and of most internal tools.",
    difficulty: "Beginner",
    starter: "Build a small to-do page with plain JavaScript, fetch and localStorage.",
  },
  typescript: {
    blurb: "Teams adopt TypeScript to stop shipping runtime type errors.",
    difficulty: "Intermediate",
    starter: "Convert a small JavaScript utility library to TypeScript with strict mode on.",
  },
  react: {
    blurb: "The most requested frontend library in the offers snapshot.",
    difficulty: "Intermediate",
    starter: "Build a searchable list of offers in React with a filter input and a detail panel.",
  },
  "spring boot": {
    blurb: "The standard Java framework behind most Slovak backend offers.",
    difficulty: "Intermediate",
    starter: "Expose a CRUD REST API for books with Spring Boot, JPA and an H2 database.",
  },
  java: {
    blurb: "Still the backbone of enterprise systems in Bratislava and Kosice.",
    difficulty: "Intermediate",
    starter: "Write a small library with streams, a custom exception hierarchy and unit tests.",
  },
  git: {
    blurb: "Every team expects you to branch, rebase and open a pull request without help.",
    difficulty: "Beginner",
    starter: "Practise a feature branch, two commits, a rebase onto main and a resolved conflict.",
  },
  linux: {
    blurb: "Servers, containers and logs all live on Linux.",
    difficulty: "Beginner",
    starter: "Set up a virtual machine: users, SSH keys, a systemd service and a log rotation rule.",
  },
  aws: {
    blurb: "Cloud skills appear in DevOps and backend offers alike.",
    difficulty: "Intermediate",
    starter: "Deploy a static site to S3 behind CloudFront and upload files with a small CLI script.",
  },
  "microsoft azure": {
    blurb: "Many corporate clients run on Azure, especially in ERP and data roles.",
    difficulty: "Intermediate",
    starter: "Deploy a containerised API to Azure Container Apps and read its logs in Log Analytics.",
  },
  terraform: {
    blurb: "Infrastructure as code is how teams keep environments reproducible.",
    difficulty: "Advanced",
    starter: "Describe a VM, a network and a firewall rule in Terraform and apply it twice.",
  },
  "rest api": {
    blurb: "Nearly every offer mentions consuming or designing an HTTP API.",
    difficulty: "Beginner",
    starter: "Document and call a public REST API with curl, then mock it in a small test.",
  },
  junit: {
    blurb: "Java teams judge juniors by the tests they write, not only by the code.",
    difficulty: "Beginner",
    starter: "Cover a price calculator with JUnit 5 tests, including parameterised and exception cases.",
  },
  hibernate: {
    blurb: "JPA and Hibernate are how Java services talk to the database.",
    difficulty: "Intermediate",
    starter: "Map a customer-order model with JPA entities and fix an N+1 query with a fetch join.",
  },
  maven: {
    blurb: "Most Java repositories are built with Maven.",
    difficulty: "Beginner",
    starter: "Split a project into two Maven modules and run tests from a shared parent POM.",
  },
  gradle: {
    blurb: "Android and modern Java projects build with Gradle.",
    difficulty: "Intermediate",
    starter: "Convert a Maven project to Gradle Kotlin DSL and add a custom test task.",
  },
  angular: {
    blurb: "Enterprise frontends in Slovakia often use Angular.",
    difficulty: "Intermediate",
    starter: "Build a two-page Angular app with a service, routing and one HTTP call.",
  },
  "node.js": {
    blurb: "JavaScript on the server powers many small services and tools.",
    difficulty: "Intermediate",
    starter: "Write an Express API with validation and one integration test against a temporary database.",
  },
  "c#": {
    blurb: "C# appears in .NET backend and desktop offers.",
    difficulty: "Intermediate",
    starter: "Build a console app that parses a CSV into records and writes a summary report.",
  },
  ".net": {
    blurb: "ASP.NET Core is the usual stack behind C# offers.",
    difficulty: "Intermediate",
    starter: "Create a minimal ASP.NET Core API with EF Core and Swagger documentation.",
  },
  go: {
    blurb: "Go shows up in infrastructure and high-throughput services.",
    difficulty: "Advanced",
    starter: "Write a small HTTP service in Go with a health endpoint and a table-driven test.",
  },
  ansible: {
    blurb: "Configuration management keeps servers identical across environments.",
    difficulty: "Intermediate",
    starter: "Write a playbook that installs nginx, copies a config file and restarts the service.",
  },
  jenkins: {
    blurb: "Older enterprises still run their pipelines on Jenkins.",
    difficulty: "Intermediate",
    starter: "Run a Jenkinsfile in Docker that builds, tests and archives a Java jar.",
  },
  "power bi": {
    blurb: "Analyst and reporting roles expect dashboards, not spreadsheets.",
    difficulty: "Beginner",
    starter: "Build a two-page Power BI report over a public dataset with one DAX measure.",
  },
  excel: {
    blurb: "Pivot tables and formulas still decide who can work with business data.",
    difficulty: "Beginner",
    starter: "Clean a messy sales sheet with pivot tables, VLOOKUP and one chart.",
  },
};

/** The curated guide for a canonical skill key, or null when the skill has no entry yet. */
export function guideFor(key: string): SkillGuide | null {
  const entry: SkillGuide | undefined = SKILL_GUIDE[key];
  return entry ?? null;
}
