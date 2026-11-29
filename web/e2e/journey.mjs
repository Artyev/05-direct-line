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

await step("onboarding: load the SIMULATED demo story (profile + 3 weeks of history)", async () => {
  await open("/onboarding?step=1");
  if (await page.locator("input[name=name]").count()) {
    await page.fill("input[name=name]", "E2E");
    await page.locator("form button[type=submit]").first().click();
    await page.waitForLoadState("networkidle");
  }
  await page.getByRole("button", { name: /load demo profile/i }).first().click();
  const confirm = page.getByRole("button", { name: /confirm|replace/i }).first();
  if (await confirm.count()) await confirm.click();
  await page.waitForFunction(() => /Demo loaded/.test(document.body.innerText), null, { timeout: 60_000 });
});

await step("import: demo repository → proposals to review", async () => {
  await open("/onboarding/import/git");
  await page.getByRole("button", { name: /demo repository/i }).click();
  await page.waitForURL(/step=2/, { timeout: LLM_TIMEOUT });
  expectText(await text(), /Spring Boot|Docker|CI\/CD/, "skill proposals");
});

await step("jobs: ranked offers with match scores", async () => {
  await open("/jobs");
  // The demo story already applied to the top offers; use the last listed one, which has no application yet.
  const href = await page.locator("table tbody tr a").last().getAttribute("href");
  if (!href) throw new Error("no job rows");
  offerId = href.split("/").pop() ?? "";
  expectText(await text(), /best match first/, "the ranked list");
});

await step("preferences: saving stays on /preferences and keeps the jobs ranked", async () => {
  await open("/preferences");
  await page.getByRole("button", { name: /save preferences/i }).click();
  await page.waitForFunction(() => /Preferences saved/.test(document.body.innerText), null, { timeout: 15_000 });
  if (!page.url().includes("/preferences")) throw new Error(`left the page: ${page.url()}`);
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
  await page.getByRole("button", { name: /generate resume|regenerate/i }).click();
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
  const send = page.getByRole("button", { name: /approve & send/i });
  if (await send.count()) {
    await send.click();
    await page.waitForURL(/applications/, { timeout: 30_000 });
  }
  // The URL changes before the streamed page replaces its loading state, so wait for the content itself.
  await page
    .waitForFunction(() => /Awaiting reply|Interview|Rejected|Sent on/.test(document.body.innerText), null, {
      timeout: 15_000,
    })
    .catch(() => {});
  expectText(await text(), /Awaiting reply|Interview|Rejected|Sent on/, "the sent application");
  const board = await page.request.get(`${BASE}/api/board/applications?offer_id=${offerId}`);
  const body = await board.json();
  if (!body.applications?.length) throw new Error("JobBoard did not receive the application");
});

await step("applications: demo inbox, an email waiting for confirmation, what to try next", async () => {
  await open("/applications");
  const body = await text();
  expectText(body, /Email connected/i, "the connected demo inbox");
  expectText(body, /Needs your confirmation/i, "an email waiting for confirmation");
  expectText(body, /What was sent/i, "the application history");
  expectText(body, /got an interview/i, "a what-to-try-next suggestion with counts");
  await page.getByRole("button", { name: /^sync$/i }).click();
  await page.waitForFunction(() => /SIMULATED week/i.test(document.body.innerText), null, { timeout: 15_000 });
});

await step("weekly goals: practice, extend a project, build from scratch", async () => {
  await open("/goals");
  const body = await text();
  expectText(body, /Practice/i, "a practice goal");
  expectText(body, /Extend a project/i, "an extend goal");
});

await step("skills interview: start, answer with a quick reply, undo", async () => {
  await open("/interview");
  const restart = page.getByRole("button", { name: /restart chat/i });
  if (await restart.count()) {
    await restart.click();
    await page.waitForLoadState("networkidle");
  }
  await page.getByRole("button", { name: /start the interview/i }).click();
  await page.getByRole("button", { name: /I ran \/ debugged it/i }).first().waitFor({ timeout: 15_000 });
  await page.getByRole("button", { name: /I ran \/ debugged it/i }).first().click();
  await page.waitForFunction(() => /Saved:/.test(document.body.innerText), null, { timeout: 15_000 });
  await page.getByRole("button", { name: /^undo$/i }).first().click();
  await page.waitForFunction(() => /Undone/.test(document.body.innerText), null, { timeout: 15_000 });
});

await step("daily search: Run now writes a SIMULATED report e-mail", async () => {
  await open("/jobs");
  expectText(await text(), /Daily search runs at \d{2}:\d{2}/, "the daily search schedule");
  await page.getByRole("button", { name: /run now/i }).click();
  await page.waitForFunction(() => /JobMaxxer daily search/.test(document.body.innerText), null, { timeout: 30_000 });
  await open("/reports");
  const body = await text();
  expectText(body, /SIMULATED e-mail/, "the simulated e-mail label");
  expectText(body, /Best matches:/, "the report body");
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
