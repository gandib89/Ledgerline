# Statement line resolution

Every imported statement line must be resolved before reconciliation. An unmatched line can be matched to a ledger movement, resolved by Create entry (which posts a journal entry against an account the user picks), or ignored with a reason. A line with a Match Suggestion can be confirmed or rejected.

## Sub-features

- `resolve-create-entry` chooses `Create entry` with the `Other account` select on a value (suggested by a rule, or picked by the user). The line becomes `Matched`.
- `category-suggestion` an unmatched debit whose description holds a keyword (rent, salary, fee, electricity...) starts on the suggested account with a hint.
- `resolve-match` picks a `Ledger movement` and chooses `Match selected`.
- `resolve-ignore` types an `Ignore reason` and chooses `Ignore line`.
- `resolve-suggestion` uses `Confirm match` or `Reject suggestion` on a `Suggested match` line.

## How to get to it (user POV)

- On `/banking`, after a statement is imported, each card in the `Statement lines` panel.

## Driving it with drive.mjs

Preconditions:

- A statement imported as in [bank-statement-import.md](./bank-statement-import.md), with the seven-line CSV from `docs/specs/category-suggestions/feature-file.md`, which includes an unmatched debit `OFFICE RENT FALGUN` of 45000.
- Ready-made journey: `journeys/banking-create-entry.mjs`.

- **Find the line.** Scope to `page.locator('article.statement-line', { hasText: 'OFFICE RENT FALGUN' })`. It shows `Needs resolution`, and its `Other account for OFFICE RENT FALGUN` select already reads `5300 - Rent Expense`, with the text `Suggested by rule: 5300 - Rent Expense` inside the card.
- **Suggestions per line (before any action).** `NABIL SERVICE CHARGE` and `SALARY ADVANCE FEE` read `5500 - Bank Charges`; `STAFF SALARY KARTIK` reads `5200 - Salaries & Wages`; `NEA ELECTRICITY BILL` reads `5400 - Utilities`; each shows its `Suggested by rule: <code> - <name>` hint. `CURRENT ACCOUNT TRANSFER` and `RENT DEPOSIT REFUND` read `Select account`, show no hint, and have `Create entry` disabled. `Unresolved` reads `7`, and no line shows `Matched`.
- **Create entry (accept).** Without touching the select, choose `Create entry`. The card shows `Matched` and its resolution buttons disappear. `Unresolved` in the footer drops by one.
- **Second view.** Choose `Journal entries` in the navigation. `Entry register` lists a `Posted` entry `Bank Adjustment BADJ-<year>-<seq>`. Choose it. Its lines table has the row `5300 · Rent Expense | OFFICE RENT FALGUN | NPR 45,000.00 | NPR 0.00` and the row `1020 · Bank — Nabil Bank Current | OFFICE RENT FALGUN | NPR 0.00 | NPR 45,000.00`.
- **Override.** On `STAFF SALARY KARTIK`, select `5900 - Other Expenses`: the hint disappears. Choose `Create entry`; the card shows `Matched`, and its journal entry debits `5900 · Other Expenses` `NPR 120,000.00` with no `5200` row.
- **Clear.** On `NEA ELECTRICITY BILL`, select `Select account`: the hint disappears, `Create entry` is disabled, and the line stays `Needs resolution`.
- **Ignore.** On another unmatched line, fill `Ignore reason for <description>`, then choose `Ignore line`. The card shows `Ignored` and the reason.
- **API view.** In the same browser context, `page.request.get('/api/v1/statements/<id>/lines', { headers: { 'X-Organization-Id': <org id> } })` (the Bearer token the app uses) returns `suggestedAccount` `{ id, code: "5300", name: "Rent Expense" }` on `OFFICE RENT FALGUN` before its entry is created, and `null` on `CURRENT ACCOUNT TRANSFER`, `RENT DEPOSIT REFUND` and any `matched` line. The id equals the id of account `5300` in `GET /api/v1/accounts`.
- **Proof.** Before and after each action, run `h.aria(<name>, page.locator('#statement-lines-panel'))` and `h.shot(<name>)`.

## Gotchas

- `Create entry` is enabled whenever the select has a value, including a suggested one, and disabled on `Select account`.
- Once the user changes the select (even back to `Select account`), the suggestion never returns for that line until the page reloads.
- `Other account` lists every active account except the bank's own ledger account, not only expenses.
- A `Suggested match` line (Match Suggestion) has no `Other account` select. Reject the suggestion first to get the unmatched resolution panel.
- A failed Create entry shows no inline error on the card, and the line stays `Needs resolution`. Check `console.log` for a 4xx response.
