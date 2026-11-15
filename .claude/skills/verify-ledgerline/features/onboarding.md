# Onboarding

A new user registers with an email and password, creates their first organization, and lands in the app shell with that organization active and its starter chart of accounts provisioned. A returning user signs in at `/login` and gets the same organization back.

## Sub-features

- `onboard-register` creates a user account from `/register`, with client-side email and password checks.
- `onboard-org` creates the first organization, makes it active, and provisions the starter chart and the fiscal year containing today.
- `onboard-sign-in` signs out and back in with the same account.

## How to get to it (user POV)

- Open `/register`, or choose `Create an account` on `/login`.
- Open `/login` to sign in again.

## Driving it with drive.mjs

Ready-made journey: `journeys/onboarding.mjs` (drives every step below plus the reused-email check).

Preconditions:

- The doctor passes. The email has not been used before (`h.registerWithOrganization` makes it unique).
- At most five auth requests (register or login) for this IP and email in the last 15 minutes.

- **Register.** Fill `Email address`, `Password` (exact) and `Confirm password`, then choose `Create account`. The URL becomes `/dashboard`, and inside the app shell `main` shows the heading "Create your first organization", the badge reads "No fiscal year", and there is no `Active organization` select yet.
- **Password check (negative).** Before a valid submit, entering `short` in both password fields and choosing `Create account` shows "Password must be at least 8 characters" and sends no request. A mismatched confirmation shows "Passwords must match".
- **Create organization.** Fill `Organization name`, then choose `Create organization`. A toast "Organization created" appears, the header shows the `Active organization` select with the new name and a `FY <label>` badge (`FY 2083/84` for dates between 2026-07-17 and 2027-07-16), and the `Primary navigation` lists `Banking`, `Invoices`, `Journal entries` and `Chart of accounts`.
- **Chart provisioned.** Choose `Chart of accounts`. The heading `Chart of accounts` shows, and the tables include `5300` Rent Expense and `1020` Bank — Nabil Bank Current.
- **Sign out and in.** Choose `Sign out`. `/login` shows the link `Create an account`. Fill `Email address` and `Password`, choose `Sign in`. The shell returns with the same organization in `Active organization`.
- **Proof.** Run `h.aria('shell')` and `h.shot('shell')` after the organization is created, and `h.shot('signed-in-again')` after signing back in.

## Gotchas

- The password field's label also matches `Confirm password` on `/register`, so use `getByLabel('Password', { exact: true })` there. On `/login` there is only one.
- `/auth/register` and `/auth/login` share one limiter: 5 requests per 15 minutes per IP plus email, successful or not. The 6th returns 429. Use a fresh email per run (the helper does).
- Reusing an email shows "Email already registered".
- The primary navigation renders even before an organization exists. Its presence alone does not prove the organization was created; check `Active organization`.
- The fiscal year badge shows the year containing today, not the plan's fixed 2082/83.
