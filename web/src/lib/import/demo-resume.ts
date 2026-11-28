// SIMULATED demo resume: reads data/demo/Alex_Kovac_CV.pdf through the real PDF reader.
import fs from "node:fs/promises";
import path from "node:path";
import { readResumePdf } from "./resume";
import type { SourceDigest } from "./types";

const DEMO_PDF = path.resolve(process.cwd(), "..", "data", "demo", "Alex_Kovac_CV.pdf");

export type DemoResumeResult = { ok: true; digest: SourceDigest } | { ok: false; error: string };

export async function readDemoResume(): Promise<DemoResumeResult> {
  try {
    const buffer = await fs.readFile(DEMO_PDF);
    const file = new File([new Uint8Array(buffer)], "Alex_Kovac_CV.pdf", { type: "application/pdf" });
    const result = await readResumePdf(file);
    if (!result.ok) return { ok: false, error: result.error };
    return { ok: true, digest: result.digest };
  } catch {
    return { ok: false, error: "The demo resume PDF is missing from data/demo." };
  }
}

