# Spec: Category Suggestions for unmatched bank debits

Source: `ledgerline-7-day-plan_1.md` §2, "Fallback if Day 5 slips": rule-based categorisation in the reconciliation module.

## Problem Statement

When an Accountant reconciles a bank statement, most of the lines nobody recorded in advance are routine money going out: bank service charges, rent, salaries, the electricity bill. Today each one shows "Needs resolution", and to clear it the Accountant scrolls a dropdown of every account in the chart (assets, liabilities, revenue and expenses together), picks the right expense account, and chooses "Create entry". The bank's description already says what the money was for ("OFFICE RENT FALGUN", "NABIL SERVICE CHARGE"), but nothing uses it, so the same lookup is repeated by hand for every line, every month.

## Solution

Ledgerline proposes a **Category Suggestion** for every unmatched bank debit whose description contains a known keyword. A small fixed ruleset maps keywords to the starter chart's expense accounts: "RENT" goes to Rent Expense, "SALARY" to Salaries & Wages, and so on. On the Banking page, the line's "Other account" dropdown starts on the suggested account, with a short note saying a rule suggested it. The Accountant checks it, changes it if it's wrong, and chooses "Create entry" as before. Nothing is posted automatically, and the line's status doesn't change until the Accountant acts. A line with no keyword match behaves exactly as it does today.

## User Stories

1. As an Accountant, I want an unmatched bank debit whose description mentions rent to have Rent Expense already selected, so that I can create its entry with one click.
2. As an Accountant, I want salary and payroll debits to default to Salaries & Wages, so that monthly payroll lines clear quickly.
3. As an Accountant, I want electricity, water, internet and phone debits to default to Utilities, so that recurring utility bills clear quickly.
4. As an Accountant, I want bank service charges, SMS charges, commissions and fees to default to Bank Charges, so that the many small bank deductions clear quickly.
5. As an Accountant, I want to see that the account was suggested by a rule, so that I know to check it rather than assume someone chose it.
6. As an Accountant, I want to change the suggested account before creating the entry, so that a wrong suggestion never forces a wrong posting.
7. As an Accountant, I want a suggestion to do nothing until I choose "Create entry", so that the ledger only changes through a deliberate action.
8. As an Accountant, I want lines with no matching keyword to look exactly as they do today, with no account selected, so that I'm never nudged towards a guess.
9. As an Accountant, I want money coming into the bank (statement credits) never to get a Category Suggestion, so that a refund mentioning "rent" isn't pushed into Rent Expense.
10. As an Accountant, I want lines that already have a Match Suggestion, are matched, are ignored or are reconciled to get no Category Suggestion, so that suggestions never compete with the matching engine.
11. As an Accountant, I want "CURRENT ACCOUNT TRANSFER" not to be read as "RENT", so that keywords match whole words only.
12. As an Accountant, I want matching to ignore upper and lower case, so that "Office rent" and "OFFICE RENT" behave the same.
13. As an Accountant, I want a description with several keywords to get one predictable suggestion, so that the result never depends on chance.
14. As an Owner who deactivated or removed one of the starter expense accounts, I want no suggestion for that rule rather than a suggestion I can't use, so that the dropdown never preselects an unavailable account.
15. As an API consumer, I want each statement line from the statement lines endpoint to carry its Category Suggestion (or `null`), so that any client can show the same suggestion.
16. As an Accountant switching between organizations, I want suggestions to use the active organization's own accounts, so that one organization's account is never offered in another.

## Implementation Decisions

### The ruleset

- It is fixed in code. It is not stored in the database, there is no per-organization editing, and there is no admin screen.
- Each rule maps a list of keywords to one starter-chart account code. Rules are checked in this order, and the first rule with any keyword in the description wins:

  | Order | Keywords | Account code | Starter-kit name |
  |---|---|---|---|
  | 1 | `SERVICE CHARGE`, `BANK CHARGE`, `SMS CHARGE`, `COMMISSION`, `FEE` | 5500 | Bank Charges |
  | 2 | `SALARY`, `SALARIES`, `PAYROLL` | 5200 | Salaries & Wages |
  | 3 | `RENT` | 5300 | Rent Expense |
  | 4 | `ELECTRICITY`, `NEA`, `WATER`, `KUKL`, `INTERNET`, `NTC`, `NCELL` | 5400 | Utilities |

- Matching ignores case, and a keyword must match as whole words: there must be a non-letter, non-digit character or the end of the string on each side. Runs of whitespace in the description count as one space, so the multi-word keyword `SERVICE CHARGE` matches "SERVICE   CHARGE".
- Examples: "OFFICE RENT FALGUN" gives 5300. "CURRENT ACCOUNT TRANSFER" gives nothing. "SALARY ADVANCE FEE" gives 5500, because rule 1 is checked before rule 2. "NEA ELECTRICITY BILL" gives 5400. "Monthly rent" gives 5300.

### Which lines get a suggestion

- Only lines with status `UNMATCHED` and a statement `debit` greater than zero (money out of the bank). Every other line gets `null`.
- The code is resolved to the **active organization's** account with that code, `type = EXPENSE` and `isActive = true`. If there is no such account, the suggestion is `null`. It never falls back to another rule.

### API contract (the backend/frontend seam; both tickets build against it)

- `GET /api/v1/statements/:id/lines` returns every element of `lines[]` with a new field:

  ```json
  "suggestedAccount": { "id": "<account uuid>", "code": "5300", "name": "Rent Expense" }
  ```

  or `"suggestedAccount": null`. The field is always present on this endpoint.
- It is worked out when the lines are read. Nothing is stored: there is no migration and no new status, and `status`, `matchConfidence` and `matchedBy` don't change. Load the organization's active expense accounts once per request, not once per line.
- The other endpoints that return a statement line (`/lines/:id/match`, `/reject`, `/create-entry`, `/ignore`, and the import response) are unchanged and don't need the field.
- The OpenAPI document gains the `suggestedAccount` property (nullable object with `id`, `code` and `name`) on the statement line schema.
- `POST /lines/:id/create-entry` is unchanged. The client sends the account the user ended up with, as today.

### Banking page

- In an unmatched line's resolution panel, the `Other account for <description>` select starts on `suggestedAccount.id` when the line has a suggestion and the user hasn't picked anything for that line yet. Once the user changes the select, their choice wins, including going back to "Select account".
- When the select is showing the suggested account, the text `Suggested by rule: <code> - <name>` (for example `Suggested by rule: 5300 - Rent Expense`) appears inside that line's resolution panel. It disappears when the user picks a different value. Lines with no suggestion show no such text.
- "Create entry" is enabled as soon as the select has a value, so a suggested line can be resolved with that one click. Its request body is the same as today.
- After any line action (confirm, reject, match, create entry, ignore), the page re-reads the statement lines, because the action responses carry no `suggestedAccount`. A keyword debit whose Match Suggestion was just rejected therefore shows its Category Suggestion straight away, without a reload. (Added after the full check found the hint missing until reload.)
- The MSW demo handlers include `suggestedAccount` on demo statement lines, so the page and its tests run against the contract without the backend.

### Terms

- **Category Suggestion** (added to `GLOSSARY.md`) is not a **Match Suggestion**. The `suggested` line status still means only a Match Suggestion.

## Testing Decisions

- Good tests drive the public seam and assert what is observable. They don't call a private helper, and they don't assert how the ruleset is structured.
- **Backend seam:** `GET /api/v1/statements/:id/lines`, called through supertest as in `backend/src/routes/banking.test.js`. Import a CSV through the existing import endpoint for a test organization, then assert `suggestedAccount` per line. Cover each rule; whole-word matching ("CURRENT ACCOUNT TRANSFER" gives `null`); rule order ("SALARY ADVANCE FEE" gives 5500); credits give `null`; a matched line (after create-entry) gives `null`; a deactivated 5300 gives `null` for a rent line; tenant isolation (the account id belongs to the requesting organization).
- Run backend tests only through `node .claude/skills/verify-ledgerline/backend-tests.mjs`, which uses the separate `ledgerline_test` database.
- **Frontend seam:** the Banking page rendered with MSW, as in `frontend/src/pages/day5-banking.test.jsx`. Assert that the select's displayed value and the hint text match the suggestion. Assert that choosing "Create entry" without touching the select posts `accountId` equal to the suggested id. Assert that changing the select removes the hint and posts the new id. Assert that a line with `suggestedAccount: null` shows "Select account" and no hint.
- End to end: the feature file `docs/specs/category-suggestions/feature-file.md`, driven by the `verify-ledgerline` skill.

## Out of Scope

- Rules each organization can edit, rule management screens, regex rules, and learning from past choices.
- Suggestions for credits (money in), for example revenue or interest income.
- Automatically creating entries or changing line status from a suggestion.
- Showing suggestions on any page other than Banking.
- AI or model-based categorisation (the plan's Day 6 extra).

## Further Notes

- Starter-kit codes are relied on by design. An organization that renamed an account keeps its suggestion, because the code is what is checked. An organization that deactivated the account loses it.
- This changes what the existing statement line resolution flow shows first: the "Other account" select for a keyword line no longer starts on "Select account".
