// SIMULATED cohort for the opt-in "Group insights" card on /applications (pitch slide 8: "students can share
// outcomes for group-level insights"). There is no real cohort: the 40 rows below are SYNTHETIC, hard-coded for the
// demo, and every number derived from them is labelled SIMULATED in the UI.
// What a real opt-in would share per student: role family, outcome counts and CV features (CV language, whether a
// public project link was included, whether the CV led with a project matching the role) — never CV text, letters,
// names or employers.
// Pure module — unit-tested in cohort-sim.test.ts.

export const COHORT_LABEL = "SIMULATED";

/** Groups with fewer students are not shown (too small to say anything). */
export const MIN_COHORT_GROUP = 5;

export type CohortStudent = {
  family: string;
  cvLanguage: "sk" | "en";
  publicProjectLink: boolean;
  /** The CV led with a project that matches the role ("which project to feature for a similar role", slide 8). */
  ledWithRoleProject: boolean;
  applications: number;
  interviews: number;
};

// SYNTHETIC: [role family, CV language, public project link, applications sent, interviews].
const ROWS: [string, "sk" | "en", boolean, number, number][] = [
  ["backend", "sk", true, 4, 2], ["frontend", "sk", true, 10, 3], ["fullstack", "sk", true, 12, 6],
  ["data", "sk", true, 12, 3], ["devops", "sk", false, 5, 1], ["qa", "en", true, 12, 2],
  ["backend", "en", false, 11, 4], ["frontend", "sk", false, 5, 2], ["fullstack", "en", false, 9, 2],
  ["data", "sk", true, 12, 1], ["devops", "sk", true, 5, 1], ["qa", "sk", false, 5, 4],
  ["backend", "en", false, 6, 1], ["frontend", "en", true, 8, 5], ["fullstack", "sk", true, 12, 4],
  ["data", "en", false, 7, 1], ["devops", "sk", true, 8, 4], ["qa", "sk", true, 9, 2],
  ["backend", "en", false, 7, 0], ["frontend", "sk", false, 6, 4], ["fullstack", "en", false, 9, 3],
  ["data", "sk", false, 4, 0], ["devops", "sk", true, 6, 1], ["qa", "en", false, 6, 2],
  ["backend", "en", true, 11, 5], ["frontend", "sk", true, 4, 0], ["fullstack", "sk", false, 8, 0],
  ["data", "en", false, 11, 4], ["devops", "en", true, 6, 1], ["qa", "en", true, 10, 1],
  ["backend", "sk", true, 5, 3], ["frontend", "sk", false, 6, 1], ["fullstack", "sk", false, 11, 4],
  ["data", "sk", false, 11, 2], ["devops", "en", false, 12, 2], ["qa", "en", true, 10, 4],
  ["backend", "sk", false, 4, 1], ["frontend", "sk", true, 10, 5], ["fullstack", "en", false, 7, 2],
  ["data", "en", true, 4, 2],
];

/**
 * SYNTHETIC rule for the featured-project column: the CV led with a role-matching project when the student got an
 * interview for at least one in four applications, with every 7th row flipped as noise. Deterministic by design.
 */
const ledWithRoleProject = (index: number, applications: number, interviews: number): boolean =>
  (interviews * 4 >= applications) !== (index % 7 === 6);

export const SIMULATED_COHORT: readonly CohortStudent[] = ROWS.map(
  ([family, cvLanguage, publicProjectLink, applications, interviews], index) => ({
    family,
    cvLanguage,
    publicProjectLink,
    ledWithRoleProject: ledWithRoleProject(index, applications, interviews),
    applications,
    interviews,
  }),
);

export type CohortGroup = {
  label: string;
  students: number;
  applications: number;
  interviews: number;
  /** Interviews per application in percent (rounded); null when the group is too small to show. */
  ratePercent: number | null;
  simulated: typeof COHORT_LABEL;
};

export type CohortInsight = { title: string; groups: CohortGroup[]; simulated: typeof COHORT_LABEL };

function group(label: string, students: readonly CohortStudent[]): CohortGroup {
  const applications = students.reduce((sum, student) => sum + student.applications, 0);
  const interviews = students.reduce((sum, student) => sum + student.interviews, 0);
  const shown = students.length >= MIN_COHORT_GROUP && applications > 0;
  return {
    label,
    students: students.length,
    applications,
    interviews,
    ratePercent: shown ? Math.round((interviews / applications) * 100) : null,
    simulated: COHORT_LABEL,
  };
}

/** Deterministic aggregates over the SIMULATED cohort: by featured project, public project link and CV language. */
export function cohortInsights(cohort: readonly CohortStudent[] = SIMULATED_COHORT): CohortInsight[] {
  return [
    {
      title: "Interview rate by the project the CV led with (similar roles)",
      groups: [
        group("Led with a project matching the role", cohort.filter((student) => student.ledWithRoleProject)),
        group("Led with an unrelated project", cohort.filter((student) => !student.ledWithRoleProject)),
      ],
      simulated: COHORT_LABEL,
    },
    {
      title: "Interview rate by public project link in the CV",
      groups: [
        group("With a public project link", cohort.filter((student) => student.publicProjectLink)),
        group("Without a link", cohort.filter((student) => !student.publicProjectLink)),
      ],
      simulated: COHORT_LABEL,
    },
    {
      title: "Interview rate by CV language",
      groups: [
        group("Slovak CV", cohort.filter((student) => student.cvLanguage === "sk")),
        group("English CV", cohort.filter((student) => student.cvLanguage === "en")),
      ],
      simulated: COHORT_LABEL,
    },
  ];
}
