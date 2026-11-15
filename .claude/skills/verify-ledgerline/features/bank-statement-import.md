# Bank statement import

An Owner registers a bank account against an unregistered bank ledger account. Then the Owner or an Accountant imports a CSV bank statement for it. The import is all-or-nothing. It reports how many lines were imported, auto-matched, suggested and left unmatched, and lists them in the `Statement lines` panel. Re-importing the exact same file is a no-op, not an error.

## Sub-features

- `import-bank-account` adds a bank account from the `New bank account` drawer. A registered ledger account is no longer offered.
- `import-csv` uploads a CSV, prefills the column mapping from the header names, and imports it.
- `import-summary` shows the counts strip, the `Statement imported` toast and the listed lines.
- `import-replay` re-uploads the same bytes, giving `0 lines imported` and no duplicate lines.
- `import-errors` covers a missing balance column, a bad row, and unmapped required columns.

## How to get to it (user POV)

- Choose `Banking` in the primary navigation (`/banking`). The heading is `Statement reconciliation`. With no bank account the page shows `No bank account configured`.

## Driving it with drive.mjs

Preconditions:

- A fresh organization from `h.registerWithOrganization()` (its creator is the Owner), with no bank account yet.

- **Add bank account.** Choose `New bank account`. In the dialog `New bank account`, `Ledger account` offers `1020 · Bank — Nabil Bank Current` and `1030 · Bank — NIC Asia Savings`. Select 1020, fill `Bank name` = `Nabil Bank`, `Account number (masked)` = `****4321` and `Opening balance` = `100000`, then choose `Add bank account`. The toast `Bank account added` appears and the `Bank account` select shows `Nabil Bank ****4321`. Reopening the dialog offers only `1030 · …`. Choose `Cancel`.
- **Upload CSV.** Use `getByLabel('Bank statement CSV').setInputFiles({ name, mimeType: 'text/csv', buffer })` with the header `Date,Description,Reference,Debit,Credit,Balance`, for example `<yesterday>,Deposit,REF1,,5000,105000` and `<today>,Fee,REF2,200,,104800`. The selects `Date column`, `Description column`, `Reference column`, `Debit column`, `Credit column` and `Balance column` appear, each prefilled with its header. `Signed amount column` reads `Not mapped`.
- **Import.** Choose `Import statement`. The strip reads `2 lines imported` and `2 unmatched`. The toast reads `2 lines are ready for reconciliation.` Each card in `#statement-lines-panel` shows its description, `<date> · <reference>`, the amount and `Needs resolution`.
- **Replay.** Upload the identical bytes again and choose `Import statement`. No error appears. The strip reads `0 lines imported` and still `2 unmatched`, and the panel still has 2 cards.
- **Missing balance.** Upload a different file, set `Balance column` to `Not mapped`, and choose `Import statement`. The alert reads `Statement rows must carry a running balance to derive opening/closing balance`.
- **Bad row.** Upload a file with one row dated `not-a-date`. The alert reads `One or more rows failed validation`, and none of its rows are imported.
- **Unmapped required column.** Set `Date column` to `Not mapped` and choose `Import statement`. The alert reads `Map the date, description, and amount (or debit/credit) columns.`, and no request is sent.
- **Proof.** Run `h.aria('imported', page.locator('#statement-lines-panel'))` and `h.shot('imported')`, plus a screenshot of each error alert.

## Gotchas

- In the CSV, `Debit` is money out of the bank and `Credit` is money in. A row must have exactly one of them. With `Signed amount column` mapped instead, a negative amount is money out.
- The `Balance` column must be mapped and filled, even though the UI does not say so. The running balances are not checked for consistency.
- Replay detection compares exact file bytes. Change one byte and the whole file imports again as a new statement.
- Matching runs only at import. Post the journal entries you want matched before importing. A brand-new organization has none, so every line is unmatched. See [statement-line-resolution.md](./statement-line-resolution.md) for a setup that produces Match Suggestions.
- Dates outside the organization's fiscal year import fine, but Create entry then fails with the toast `No fiscal year covers <date>`. Use dates within the last two weeks.
- `New bank account` shows only for the Owner (`org.manage`). An Accountant can import but not add accounts.
- Imports are limited to 10 per hour per organization. A fresh organization per run avoids the limit.
- Header prefill matches column names exactly, ignoring case (`date`, `description`, `reference`, `debit`, `credit`, `balance` and a few synonyms). Otherwise map the columns by hand.
- To scope a card, match its description heading exactly: `page.locator('article.statement-line', { has: page.locator('strong', { hasText: /^Fee$/ }) })`. A plain `hasText: 'Fee'` also matches the `Other account` option `5600 - Professional Fees` in every card.
