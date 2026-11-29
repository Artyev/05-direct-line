"use server";

// Server Actions for the three import pages: read a source, propose skills, store them, redirect to the next step
// (onboarding step 2, or the skills interview when the form says from=app).
// Every action returns { ok:false, error } for user mistakes; unexpected failures are caught and reported.
// redirect() works by throwing, so it is called only AFTER the try/catch blocks (see `finish`).
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { addProposals, createImport } from "@/lib/proposals";
import { listProjects, upsertProject } from "@/lib/profile";
import { projectFromRepo } from "@/lib/import/project-from-repo";
import { proposeSkills } from "@/lib/import/extract";
import { readGithubRepo } from "@/lib/import/github";
import { localRepoImportEnabled, readLocalRepo } from "@/lib/import/local-git";
import { readDemoRepo } from "@/lib/import/demo-repo";
import { parseSession, sessionDigest } from "@/lib/import/sessions";
import { readDemoSessions } from "@/lib/import/demo-sessions";
import { readResumePdf } from "@/lib/import/resume";
import { readDemoResume } from "@/lib/import/demo-resume";
import type { SourceDigest } from "@/lib/import/types";
import { UPLOAD_LIMIT_BYTES, UPLOAD_LIMIT_LABEL } from "@/lib/upload-limit";
import { formText } from "@/lib/value";

export type ImportResult = { ok: boolean; error?: string };

type Read = { ok: true; digests: SourceDigest[] } | { ok: false; error: string };

/** Runs propose → store for one digest. */
async function ingest(digest: SourceDigest): Promise<ImportResult> {
  const proposed = await proposeSkills(digest);
  if (!proposed.ok) {
    createImport({ sourceKind: digest.kind, sourceRef: digest.ref, status: "failed", message: proposed.error });
    return { ok: false, error: proposed.error };
  }
  const importId = createImport({
    sourceKind: digest.kind,
    sourceRef: digest.ref,
    status: "ok",
    message: proposed.note ?? null,
  });
  addProposals(importId, proposed.proposals);
  if (digest.project) {
    const project = projectFromRepo(digest.project, await listProjects());
    if (project) upsertProject(project);
  }
  return { ok: true };
}

/**
 * Where to go after a successful import: onboarding continues with step 2 (review); from inside the app
 * (Sources, Weekly goals) the new findings are confirmed in the skills interview.
 */
function afterImport(formData: FormData | undefined): string {
  return formData && formText(formData, "from") === "app" ? "/interview" : "/onboarding?step=2";
}

/** Reads the source, ingests every digest, and redirects to the next step on success. */
async function finish(read: () => Promise<Read>, failure: string, formData?: FormData): Promise<ImportResult> {
  try {
    const result = await read();
    if (!result.ok) return { ok: false, error: result.error };
    for (const digest of result.digests) {
      const ingested = await ingest(digest);
      if (!ingested.ok) return ingested;
    }
  } catch {
    return { ok: false, error: failure };
  }
  revalidatePath("/onboarding");
  revalidatePath("/experience");
  revalidatePath("/integrations");
  revalidatePath("/interview");
  redirect(afterImport(formData));
}

const one = async (
  reader: Promise<{ ok: true; digest: SourceDigest } | { ok: false; error: string }>,
): Promise<Read> => {
  const read = await reader;
  return read.ok ? { ok: true, digests: [read.digest] } : read;
};

export async function importGithubAction(_prev: ImportResult, formData: FormData): Promise<ImportResult> {
  const url = formText(formData, "url").trim();
  const author = formText(formData, "author").trim();
  if (!url) return { ok: false, error: "Enter a GitHub repository URL." };
  return finish(
    () => one(readGithubRepo(url, author || undefined)),
    "Something went wrong while reading the repository. Try again.",
    formData,
  );
}

export async function importLocalRepoAction(_prev: ImportResult, formData: FormData): Promise<ImportResult> {
  if (!localRepoImportEnabled()) {
    return { ok: false, error: "Local folders can be read only when JobMaxxer runs on your own computer." };
  }
  const path = formText(formData, "path").trim();
  if (!path) return { ok: false, error: "Enter the absolute path to a folder." };
  return finish(() => one(readLocalRepo(path)), "Something went wrong while reading the folder. Try again.", formData);
}

export async function importDemoRepoAction(_prev: ImportResult, formData: FormData): Promise<ImportResult> {
  return finish(() => one(readDemoRepo()), "Something went wrong while loading the demo repository.", formData);
}

export async function importSessionsAction(_prev: ImportResult, formData: FormData): Promise<ImportResult> {
  const files = formData.getAll("files").filter((value): value is File => value instanceof File && value.size > 0);
  if (files.length === 0) return { ok: false, error: "Choose at least one .jsonl session file." };
  for (const file of files) {
    if (!file.name.toLowerCase().endsWith(".jsonl")) {
      return { ok: false, error: `${file.name}: only .jsonl files are supported.` };
    }
  }
  if (files.reduce((sum, file) => sum + file.size, 0) > UPLOAD_LIMIT_BYTES) {
    return { ok: false, error: `The selected files are larger than ${UPLOAD_LIMIT_LABEL} together.` };
  }
  return finish(async () => {
    const digests: SourceDigest[] = [];
    for (const file of files) {
      const parsed = parseSession(file.name, await file.text());
      if (!parsed.ok) return { ok: false, error: `${file.name}: ${parsed.error}` };
      digests.push(sessionDigest(file.name, parsed.session));
    }
    return { ok: true, digests };
  }, "Something went wrong while reading the sessions. Try again.", formData);
}

export async function importDemoSessionsAction(_prev: ImportResult, formData: FormData): Promise<ImportResult> {
  return finish(readDemoSessions, "Something went wrong while loading the demo sessions.", formData);
}

export async function importResumeAction(_prev: ImportResult, formData: FormData): Promise<ImportResult> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose a PDF file." };
  return finish(() => one(readResumePdf(file)), "Something went wrong while reading the PDF. Try again.", formData);
}

export async function importDemoResumeAction(_prev: ImportResult, formData: FormData): Promise<ImportResult> {
  return finish(() => one(readDemoResume()), "Something went wrong while loading the demo resume.", formData);
}
