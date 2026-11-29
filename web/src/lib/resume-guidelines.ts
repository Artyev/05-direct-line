// Resume and cover-letter guidelines from three public career-advice pages (read 2026-11-29), with a short verbatim
// quote each. "code" guidelines are guaranteed by our own logic (facts only, claim check, relevance filter, skills
// list built by code); "ai" guidelines are sent to the model, which reports the ids it applied.
// The pages are not fetched at runtime: the rules below are the distilled, cited version.

export type GuidelineSource = "Harvard" | "MIT" | "Europass";

export type Guideline = {
  id: string;
  source: GuidelineSource;
  url: string;
  /** What we do with it, in one line (shown in the app and sent to the model for "ai" guidelines). */
  rule: string;
  /** Short verbatim quote from the page. */
  quote: string;
  by: "code" | "ai";
};

export const GUIDELINE_PAGES: Record<GuidelineSource, { title: string; url: string }> = {
  Harvard: {
    title: "AI for Resumes and Cover Letters — Harvard FAS Mignone Center for Career Success",
    url: "https://careerservices.fas.harvard.edu/ai-resumes-and-cover-letters/",
  },
  MIT: {
    title: "Sample resumes and Using AI for your resume and CV — MIT CAPD",
    url: "https://capd.mit.edu/resources/sample-resumes/",
  },
  Europass: {
    title: "Create your Europass CV — Europass",
    url: "https://europass.europa.eu/en/create-europass-cv",
  },
};

const HARVARD = GUIDELINE_PAGES.Harvard.url;
const MIT_AI = "https://capd.mit.edu/resources/using-ai-for-your-resume-and-cv/";
const EUROPASS = GUIDELINE_PAGES.Europass.url;

export const GUIDELINES: Guideline[] = [
  {
    id: "harvard-every-line",
    source: "Harvard",
    url: HARVARD,
    rule: "Every line comes from a verified fact, so the candidate can talk about it in an interview.",
    quote: "Be able to speak to every line of your resume if asked in an interview.",
    by: "code",
  },
  {
    id: "mit-no-invention",
    source: "MIT",
    url: MIT_AI,
    rule: "Invented or exaggerated claims are removed by the claim check.",
    quote: "AI will sometimes invent details or exaggerate experience to match a job description",
    by: "code",
  },
  {
    id: "europass-focus",
    source: "Europass",
    url: EUROPASS,
    rule: "Only projects that match the job are kept; the rest are listed as left out.",
    quote: "Focus on facts and main points that match the job you have in mind.",
    by: "code",
  },
  {
    id: "harvard-list-skills",
    source: "Harvard",
    url: HARVARD,
    rule: "Skills are listed explicitly, in a plain layout that applicant tracking systems can read.",
    quote: "explicitly listing your skills",
    by: "code",
  },
  {
    id: "harvard-keywords",
    source: "Harvard",
    url: HARVARD,
    rule: "Use the job description's own keywords, in context, only where a fact supports them.",
    quote: "including keywords from the job description in context",
    by: "ai",
  },
  {
    id: "europass-about-me",
    source: "Europass",
    url: EUROPASS,
    rule: "The summary says why the candidate fits this particular job.",
    quote: "highlight why you are the best person for the job",
    by: "ai",
  },
  {
    id: "mit-par",
    source: "MIT",
    url: MIT_AI,
    rule: "Bullets follow project/problem → action → result where a fact gives a result; never invent one.",
    quote: "Many strong bullets follow a PAR format: project/problem, action you took, result you achieved.",
    by: "ai",
  },
  {
    id: "europass-strong-verbs",
    source: "Europass",
    url: EUROPASS,
    rule: "Start bullets with a strong verb and keep the language clear and simple.",
    quote: "Use strong verbs (e.g. ‘managed’, ‘developed’, ‘increased’).",
    by: "ai",
  },
  {
    id: "mit-own-voice",
    source: "MIT",
    url: MIT_AI,
    rule: "Sound like the student, not overly polished or corporate.",
    quote: "Your resume should sound like you, not like a bot.",
    by: "ai",
  },
  {
    id: "harvard-letter-examples",
    source: "Harvard",
    url: HARVARD,
    rule: "The cover letter makes its case with specific, accurate examples from the facts.",
    quote: "Include specific examples.",
    by: "ai",
  },
];

const AI_IDS = new Set(GUIDELINES.filter((guideline) => guideline.by === "ai").map((guideline) => guideline.id));

/** Guidelines our code guarantees for every draft (AI or template). */
export const CODE_GUIDELINE_IDS = GUIDELINES.filter((guideline) => guideline.by === "code").map((g) => g.id);

/** The block of the system prompt that lists the "ai" guidelines with their ids and sources. */
export function guidelinesPrompt(): string {
  return GUIDELINES.filter((guideline) => guideline.by === "ai")
    .map((guideline) => `- [${guideline.id}] (${guideline.source}) ${guideline.rule}`)
    .join("\n");
}

/** Keeps only known "ai" guideline ids from the model's answer, once each, in catalogue order. */
export function parseAppliedGuidelines(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const reported = new Set(value.filter((item): item is string => typeof item === "string").map((item) => item.trim()));
  return GUIDELINES.filter((guideline) => AI_IDS.has(guideline.id) && reported.has(guideline.id)).map((g) => g.id);
}

/** Resolves ids to guidelines, ignoring unknown ones (drafts stored by an older catalogue). */
export function guidelinesByIds(ids: string[]): Guideline[] {
  const wanted = new Set(ids);
  return GUIDELINES.filter((guideline) => wanted.has(guideline.id));
}
