// End-to-end check of the whole Direct Line journey in a real browser (headless Chromium via playwright-core).
// Run against a running app:  npm run dev   (other terminal)  then  npm run e2e
//   E2E_BASE_URL   app URL (default http://localhost:3000)
//   CHROME_PATH    Chromium/Chrome binary (default: the browser installed by `npx playwright-core install chromium`)
// Works without an LLM key: imports then use file signals only and the resume uses the template draft.
// NOTE: it loads the SIMULATED demo profile, which replaces the current profile in the local database.
import { chromium } from "playwright-core";

const BASE = (process.env.E2E_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const LLM_TIMEOUT = 150_000;
let failures = 0;

async function step(name, run) {
  const started = Date.now();
  try {
    await run();
    console.log(`✓ ${name} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
  } catch (error) {
    failures += 1;
    console.log(`✗ ${name}: ${error instanceof Error ? error.message.split("\n")[0] : error}`);
  }
}

function expectText(text, pattern, what) {
  if (!pattern.test(text)) throw new Error(`expected ${what} (${pattern})`);
}

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
const consoleErrors = [];
page.on("pageerror", (error) => consoleErrors.push(error.message));
page.on("console", (message) => message.type() === "error" && consoleErrors.push(message.text()));
const text = () => page.evaluate(() => document.body.innerText);
const open = async (path) => {
  await page.goto(BASE + path);
  await page.waitForLoadState("networkidle");
};
let offerId = "";

await step("onboarding: load the SIMULATED demo profile", async () => {
  await open("/onboarding?step=1");
  if (await page.locator("input[name=name]").count()) {
    await page.fill("input[name=name]", "E2E");
    await page.locator("form button[type=submit]").first().click();
    await page.waitForLoadState("networkidle");
  }
  await page.getByRole("button", { name: /load demo profile/i }).first().click();
  const confirm = page.getByRole("button", { name: /confirm|replace/i }).first();
  if (await confirm.count()) await confirm.click();
  await page.waitForFunction(() => /Demo data|Alex Kovac/.test(document.body.innerText), null, { timeout: 15_000 });
});

await step("import: demo repository → proposals to review", async () => {
  await open("/onboarding/import/git");
  await page.getByRole("button", { name: /demo repository/i }).click();
  await page.waitForURL(/step=2/, { timeout: LLM_TIMEOUT });
  expectText(await text(), /Spring Boot|Docker|CI\/CD/, "skill proposals");
});

await step("jobs: ranked offers with match scores", async () => {
  await open("/jobs");
  const href = await page.locator("table tbody tr a").first().getAttribute("href");
  if (!href) throw new Error("no job rows");
  offerId = href.split("/").pop() ?? "";
  expectText(await text(), /\/100/, "a match score");
});

await step("job detail: requirements quoted from the offer, with statuses", async () => {
  await open(`/jobs/${offerId}`);
  expectText(await text(), /Requirements/, "the requirements card");
  expectText(await text(), /Verified|Not confirmed|Partial match/, "requirement statuses");
});

await step("skill gaps: the next skill to build", async () => {
  await open("/skills");
  expectText(await text(), /jobs mention/, "demand of the top gap");
});

await step("resume: generate from verified facts, no unverified claims", async () => {
  await open(`/resume?offer=${offerId}`);
  await page.getByRole("button", { name: /generate resume/i }).click();
  await page.getByRole("button", { name: /approve & send/i }).waitFor({ timeout: LLM_TIMEOUT });
  const body = await text();
  expectText(body, /Professional summary/i, "the resume preview");
  expectText(body, /0 unverified claims|removed by the claim check/i, "the claim-check result");
});

await step("resume PDF downloads", async () => {
  const response = await page.request.get(`${BASE}/api/resume/${offerId}/pdf`);
  if (response.status() !== 200 || !(response.headers()["content-type"] ?? "").includes("pdf")) {
    throw new Error(`HTTP ${response.status()}`);
  }
});

await step("approve & send to JobBoard (mock portal API)", async () => {
  await page.getByRole("button", { name: /approve & send/i }).click();
  await page.waitForURL(/applications/, { timeout: 30_000 });
  expectText(await text(), /Awaiting reply|Interview|Rejected/, "the sent application");
  const board = await page.request.get(`${BASE}/api/board/applications?offer_id=${offerId}`);
  const body = await board.json();
  if (!body.applications?.length) throw new Error("JobBoard did not receive the application");
});

await step("applications: one SIMULATED week of employer replies", async () => {
  await page.getByRole("button", { name: /simulate employer replies/i }).click();
  await page.waitForFunction(() => /SIMULATED week|waiting for a reply/i.test(document.body.innerText), null, {
    timeout: 15_000,
  });
});

await step("hassle receipt: measured and estimated numbers", async () => {
  await open("/receipt");
  const body = await text();
  expectText(body, /Measured/, "measured labels");
  expectText(body, /Estimated/, "estimated labels");
});

await step("no errors in the browser console", async () => {
  if (consoleErrors.length > 0) throw new Error(consoleErrors[0].slice(0, 200));
});

await browser.close();
console.log(failures === 0 ? "\nAll journey steps passed." : `\n${failures} step(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
