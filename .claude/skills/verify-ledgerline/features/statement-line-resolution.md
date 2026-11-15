# Statement line resolution

Every imported statement line must be resolved before reconciliation. An unmatched line can be matched to a ledger movement, resolved by Create entry (which posts a journal entry against an account the user picks), or ignored with a reason. A line with a Match Suggestion can be confirmed or rejected.

## Sub-features

- `resolve-create-entry` picks an `Other account` and chooses `Create entry`. The line becomes `Matched`.
- `resolve-match` picks a `Ledger movement` and chooses `Match selected`.
- `resolve-ignore` types an `Ignore reason` and chooses `Ignore line`.
- `resolve-suggestion` uses `Confirm match` or `Reject suggestion` on a `Suggested match` line.

## How to get to it (user POV)

- On `/banking`, after a statement is imported, each card in the `Statement lines` panel.

## Driving it with drive.mjs

Preconditions:

- A statement imported as in [bank-statement-import.md](./bank-statement-import.md), with an unmatched debit line `OFFICE RENT FALGUN` of 45000.
- Ready-made journey: `journeys/banking-create-entry.mjs`.

- **Find the line.** Scope to `page.locator('article.statement-line', { hasText: 'OFFICE RENT FALGUN' })`. It shows `Needs resolution`, and its `Other account for OFFICE RENT FALGUN` select reads `Select account`.
- **Create entry.** Select `5300 - Rent Expense` in `Other account for OFFICE RENT FALGUN`, then choose `Create entry`. The card shows `Matched` and its resolution buttons disappear. `Unresolved` in the footer drops by one.
- **Second view.** Choose `Journal entries` in the navigation. `Entry register` lists a `Posted` entry `Bank Adjustment BADJ-<year>-<seq>`. Choose it. Its lines table has the row `5300 · Rent Expense | OFFICE RENT FALGUN | NPR 45,000.00 | NPR 0.00` and the row `1020 · Bank — Nabil Bank Current | OFFICE RENT FALGUN | NPR 0.00 | NPR 45,000.00`.
- **Ignore.** On another unmatched line, fill `Ignore reason for <description>`, then choose `Ignore line`. The card shows `Ignored` and the reason.
- **Proof.** Before and after each action, run `h.aria(<name>, page.locator('#statement-lines-panel'))` and `h.shot(<name>)`.

## Gotchas

- `Create entry` stays disabled until an account is selected.
- `Other account` lists every active account except the bank's own ledger account, not only expenses.
- A `Suggested match` line (Match Suggestion) has no `Other account` select. Reject the suggestion first to get the unmatched resolution panel.
- A failed Create entry shows no inline error on the card, and the line stays `Needs resolution`. Check `console.log` for a 4xx response.
