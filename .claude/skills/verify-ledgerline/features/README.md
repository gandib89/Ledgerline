# Ledgerline verification map

This folder is the maintained source for verifying Ledgerline's user-facing behaviour. Read this index before driving the app, then use the matching feature file as the recipe.

## Baseline preconditions

- The app is running via `start.mjs`, and `doctor.mjs` exits 0.
- Every journey starts with `h.registerWithOrganization()`, which gives a fresh user and organization: the starter chart of accounts, no bank accounts, no documents, and one fiscal year (the one containing today).
- Never drive an instance this run did not start.

## Driving conventions

- Run journeys through `drive.mjs`. Prefer roles and accessible names over CSS. A CSS class is used only to scope a statement line card (`article.statement-line`, filtered by its description text).
- Date statement lines inside today's fiscal year. Today and yesterday are always safe.
- Money is shown as `NPR 45,000.00`. Account options read `<code> - <name>` in statement line dropdowns and `<code> · <name>` in the bank account drawer.

## Proof and skip reporting

- Capture the state before and after each action (ARIA snapshot and screenshot) and note observed values in `journey.log`.
- Check every mutation from a second view, such as the line status or the Journal entries page.
- Report an unreachable path with the command you tried and the precondition that was not met. Never report a skipped entry point as verified through another path.

## Features

- [Onboarding](./onboarding.md): register, create the first organization, land in the app shell.
- [Bank statement import](./bank-statement-import.md): add a bank account, import a CSV, read the import summary.
- [Statement line resolution](./statement-line-resolution.md): resolve each statement line by match, Create entry or Ignore, and confirm or reject Match Suggestions.
