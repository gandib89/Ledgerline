// Runs one browser journey against the running Ledgerline UI with Playwright.
//
//   node .claude/skills/verify-ledgerline/drive.mjs <journey.mjs> <artifacts-dir>
//
// Playwright and Chromium live outside the repo, in the verification workspace
// (LEDGERLINE_VERIFY_HOME, default C:/Projects/test/Ledgerline-mateto-verify).
// The journey module default-exports `async ({ page, h }) => {}`; `h` is below.
// Writes trace.zip and console.log to the artifacts dir; journeys add their own
// screenshots/aria snapshots through h.shot / h.aria. Exit 0 = journey passed.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [journeyPath, artifactsArg] = process.argv.slice(2);
if (!journeyPath || !artifactsArg) {
  console.error('usage: node drive.mjs <journey.mjs> <artifacts-dir>');
  process.exit(2);
}
const home = process.env.LEDGERLINE_VERIFY_HOME ?? 'C:/Projects/test/Ledgerline-mateto-verify';
process.env.PLAYWRIGHT_BROWSERS_PATH ??= path.join(home, 'browsers');
const { chromium } = createRequire(path.join(home, 'package.json'))('playwright');

const artifacts = path.resolve(artifactsArg);
mkdirSync(artifacts, { recursive: true });
const base = process.env.LEDGERLINE_UI ?? 'http://localhost:5173';
const consoleLog = path.join(artifacts, 'console.log');
writeFileSync(consoleLog, '');

const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: base, viewport: { width: 1440, height: 1000 } });
await context.tracing.start({ screenshots: true, snapshots: true });
const page = await context.newPage();
page.on('console', (message) => appendFileSync(consoleLog, `[${message.type()}] ${message.text()}\n`));

const h = {
  artifacts,
  runId: Date.now().toString(36),
  // Fresh user + organization per run, so journeys never touch seeded or
  // another run's data. The starter kit gives the org its chart of accounts.
  async registerWithOrganization(orgName = `Verify Org ${h.runId}`) {
    const email = `verify-${h.runId}@example.test`;
    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password', { exact: true }).fill('Verify@2026');
    await page.getByLabel('Confirm password').fill('Verify@2026');
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.getByLabel('Organization name').fill(orgName);
    await page.getByRole('button', { name: 'Create organization' }).click();
    await page.getByLabel('Active organization').waitFor();
    return { email, orgName };
  },
  async shot(name) { await page.screenshot({ path: path.join(artifacts, `${name}.png`), fullPage: true }); },
  async aria(name, locator = page.locator('main')) { writeFileSync(path.join(artifacts, `${name}.aria.txt`), await locator.ariaSnapshot()); },
  note(line) { appendFileSync(path.join(artifacts, 'journey.log'), `${line}\n`); console.log(line); },
};

let failed = false;
try {
  const journey = (await import(pathToFileURL(path.resolve(journeyPath)).href)).default;
  await journey({ page, h });
  h.note('JOURNEY PASSED');
} catch (error) {
  failed = true;
  h.note(`JOURNEY FAILED: ${error.stack ?? error}`);
  await h.shot('failure').catch(() => {});
} finally {
  await context.tracing.stop({ path: path.join(artifacts, 'trace.zip') });
  await browser.close();
}
process.exitCode = failed ? 1 : 0;
