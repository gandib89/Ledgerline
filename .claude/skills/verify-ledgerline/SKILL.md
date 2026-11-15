---
name: verify-ledgerline
description: Launch the Ledgerline accounting app (Express API + React/Vite UI) locally and drive it in a real Chromium with Playwright to prove user-facing behaviour, with screenshots, ARIA snapshots and traces as evidence. Use when verifying a Ledgerline feature end to end, not just its unit tests.
---

# Verify Ledgerline

Ledgerline is a web app: an Express API on `http://localhost:3000` and a React UI served by Vite on `http://localhost:5173`, which proxies `/api/v1` to the API. Users only touch the UI, so proofs drive the UI. Paths below are relative to the repository root.

## Prerequisites (once per machine)

- Postgres 16 on `:5432` and Redis 7 on `:6379`: `docker compose up -d` from the repo root, then wait for both containers to show `(healthy)` in `docker ps`.
- Dependencies: `node .claude/skills/verify-ledgerline/setup.mjs` (runs `npm ci` in `backend/` and `frontend/`, then `prisma generate`). `backend/.env` is optional. Without it, `start.mjs` uses the committed `backend/.env.example` values.
- A second database for the backend tests: `docker exec ledgerline-mateto-postgres-1 psql -U ledgerline -c "CREATE DATABASE ledgerline_test"`.
- Playwright and Chromium live **outside the repo**, in the verification workspace `C:/Projects/test/Ledgerline-mateto-verify` (`playwright@1.56.1`, browsers in its `browsers/` folder). Override the location with `LEDGERLINE_VERIFY_HOME`. To rebuild it: `npm i playwright@1.56.1` there, then `PLAYWRIGHT_BROWSERS_PATH=<home>/browsers node node_modules/playwright/cli.js install chromium`.

## Backend tests

```bash
node .claude/skills/verify-ledgerline/backend-tests.mjs [vitest args]
```

The backend suites TRUNCATE their database, so this runner points them at the separate `ledgerline_test` database (it migrates it first). Never run `npm test` in `backend/` while the app is running against the dev database.

## Launch

```bash
node .claude/skills/verify-ledgerline/start.mjs
```

It runs `prisma migrate deploy`, then starts the API and Vite in the foreground and stops both on Ctrl+C or SIGTERM. Roles and permissions are created at API boot, so an empty, migrated database is usable. No seed is needed: every journey registers its own user and organization. It is ready when the doctor passes.

Only one instance can run: ports 3000 and 5173 are fixed (the Vite proxy hard-codes `:3000`), and all runs share the one Postgres database. Isolation comes from a fresh user and organization per journey, not a fresh database.

## Doctor

```bash
node .claude/skills/verify-ledgerline/doctor.mjs
```

Read-only. Exits 0 when `GET :3000/healthz` returns `{"status":"ok"}` and `:5173/` serves the app shell. Run it first, and again whenever anything looks off. If the ports answer but you did not start the instance, it may be running another branch's code: do not drive it, report it.

## Drive

```bash
node .claude/skills/verify-ledgerline/drive.mjs <journey.mjs> <artifacts-dir>
```

A journey is an ES module: `export default async ({ page, h }) => { ... }`. `page` is a Playwright page with `baseURL` set to the UI. Throwing (or a failed `node:assert`) fails the journey. The helper `h` gives you:

- `h.registerWithOrganization(name?)` registers `verify-<runId>@example.test` / `Verify@2026` at `/register`, creates an organization (starter chart of accounts, with only the fiscal year containing today), and waits for the app shell. Call it first.
- `h.shot(name)` takes a full-page screenshot to `<artifacts>/<name>.png`.
- `h.aria(name, locator?)` writes an ARIA snapshot of `main`, or of the locator you pass, to `<artifacts>/<name>.aria.txt`.
- `h.note(line)` appends a line to `<artifacts>/journey.log`.

Use stable handles: roles and accessible names (`getByRole('button', { name: 'Create entry' })`) and the `aria-label`s the UI sets (`Other account for <description>`). Never use coordinates. Ready-made journeys are in `journeys/`, and each feature file in `features/` gives its recipe.

## Evidence

Every run writes `trace.zip` (open it with `npx playwright show-trace`) and `console.log` (the browser console) to the artifacts dir, plus `failure.png` when the journey fails. Proof standards:

- Drive the real user path in the UI. No test-only endpoints, no setting state directly in the database.
- Capture the state before the action and the state after it (an ARIA snapshot plus a screenshot each), not only the final screen.
- Check side effects from a second view. For example, after Create entry the line shows `Matched` and its action buttons are gone, and the journal entry appears under Journal entries.
- Record the observed values in `journey.log` with `h.note`, such as the selected option text and statuses.

## Cleanup

Stop `start.mjs` with Ctrl+C (or SIGTERM to the process you started). It kills only its own two children. Never kill `node` by name. Leave the Docker containers running unless you started them. Users and organizations created by journeys stay in the dev database, which is harmless because each run uses a unique email. Artifacts are never deleted by cleanup.

## Features

See [features/README.md](features/README.md).
