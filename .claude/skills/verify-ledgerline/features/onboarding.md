# Onboarding

A new user registers with an email and password, creates their first organization, and lands in the app shell with that organization active and its starter chart of accounts provisioned.

## Sub-features

- `onboard-register` creates a user account from `/register`.
- `onboard-org` creates the first organization and makes it active.

## How to get to it (user POV)

- Open `/register`, or choose `Create an account` on `/login`.

## Driving it with drive.mjs

Preconditions:

- The doctor passes. The email has not been used before (`h.registerWithOrganization` makes it unique).

- **Register.** Fill `Email address`, `Password` (exact) and `Confirm password`, then choose `Create account`. The "Create your first organization" card appears.
- **Create organization.** Fill `Organization name`, then choose `Create organization`. The header shows the `Active organization` select with the new name, and the primary navigation shows `Banking`, `Invoices` and the other sections.
- **Chart provisioned.** Choose `Chart of accounts` in the navigation. The heading `Chart of accounts` shows, and the list includes `5300` Rent Expense and `1020` Bank — Nabil Bank Current.
- **Proof.** Run `h.aria('shell')` and `h.shot('shell')` after the organization is created.

## Gotchas

- The password field's label also matches `Confirm password`, so use `getByLabel('Password', { exact: true })`.
- Login is rate limited per IP. Repeated failed logins in one run can return 429.
- The fiscal year badge shows the year containing today (for example `FY 2083/84`), not the plan's fixed 2082/83.
