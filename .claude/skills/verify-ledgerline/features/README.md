# Ledgerline verification map

This folder is the maintained source for verifying Ledgerline's user-facing behaviour. Read this index before driving the app, then use the matching feature file as the recipe.

## Baseline preconditions

- The app is running via `start.mjs`, and `doctor.mjs` exits 0.
- Every journey starts with `h.registerWithOrganization()`, which gives a fresh user and organization: the starter chart of accounts, no bank accounts, no documents, and one fiscal year (the one containing today).
- Never drive an instance this run did not start.

## Driving conventions

- Run journeys through `drive.mjs`. Prefer roles and accessible names over CSS. CSS is used only to scope a statement line card (`article.statement-line` with an exact `strong` description) and to read the reconciliation footer (`.reconciliation-footer`), which have no accessible handle.
- Date statement lines and journal entries inside today's fiscal year. The last two weeks are always safe.
- Money is shown as `NPR 45,000.00`, and negatives as `NPR (500.00)`. Account options read `<code> - <name>` in statement line dropdowns and `<code> · <name>` in the bank account drawer and journal voucher.
- Each feature has a ready-made journey in `../journeys/` that drives its whole recipe and fails on any deviation.

## Proof and skip reporting

- Capture the state before and after each action (ARIA snapshot and screenshot) and note observed values in `journey.log`.
- Check every mutation from a second view, such as the line status or the Journal entries page.
- Report an unreachable path with the command you tried and the precondition that was not met. Never report a skipped entry point as verified through another path.

## Features

- [Onboarding](./onboarding.md): register (with password checks), create the first organization, sign out and in. Journey: `journeys/onboarding.mjs`.
- [Bank statement import](./bank-statement-import.md): add a bank account, import a CSV, replay it, hit the import errors. Journey: `journeys/bank-statement-import.mjs`.
- [Statement line resolution](./statement-line-resolution.md): Category Suggestions, Create entry, confirm or reject Match Suggestions, Match selected, Ignore, and prepare and complete reconciliation. Journeys: `journeys/banking-create-entry.mjs` and `journeys/resolve-and-reconcile.mjs`.
