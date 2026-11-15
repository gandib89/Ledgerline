# Statement line resolution

Every imported statement line must be resolved before reconciliation. An unmatched line can be matched to a ledger movement, resolved by Create entry (which posts a journal entry against an account the user picks, prefilled by a Category Suggestion for keyword debits), or ignored with a reason. A line with a Match Suggestion can be confirmed or rejected. Once nothing is unresolved and the difference is zero, the user prepares and completes the reconciliation, and matched lines become `Reconciled`.

## Sub-features

- `category-suggestion` an unmatched debit whose description holds a keyword (rent, salary, fee, electricity...) starts on the suggested expense account with a `Suggested by rule` hint.
- `resolve-create-entry` chooses `Create entry` with the `Other account` select on a value (suggested by a rule, or picked by the user). The line becomes `Matched` at `100% confidence`.
- `resolve-suggestion` uses `Confirm match` or `Reject suggestion` on a `Suggested match` line.
- `resolve-match` picks a `Ledger movement` and chooses `Match selected`.
- `resolve-ignore` types an `Ignore reason` and chooses `Ignore line`.
- `reconcile-complete` uses `Prepare reconciliation`, then `Complete reconciliation`.

## How to get to it (user POV)

- On `/banking`, after a statement is imported, each card in the `Statement lines` panel, and the footer below it (`Book`, `Bank`, `Difference`, `Unresolved`).

## Driving it with drive.mjs

Two setups cover everything. Category Suggestions need only a fresh organization. Match Suggestions and Match selected need journal entries posted **before** the import, because matching runs only at import.

### A. Category Suggestions (fresh organization)

Preconditions:

- A statement imported as in [bank-statement-import.md](./bank-statement-import.md), with the seven-line CSV from `docs/specs/category-suggestions/feature-file.md`. That CSV includes an unmatched debit `OFFICE RENT FALGUN` of 45000.
- Ready-made journey for the create-entry path: `journeys/banking-create-entry.mjs`.

- **Suggestions per line (before any action).**
  - `OFFICE RENT FALGUN` reads `5300 - Rent Expense` and shows `Suggested by rule: 5300 - Rent Expense`.
  - `NABIL SERVICE CHARGE` and `SALARY ADVANCE FEE` read `5500 - Bank Charges`.
  - `STAFF SALARY KARTIK` reads `5200 - Salaries & Wages`.
  - `NEA ELECTRICITY BILL` reads `5400 - Utilities`.
  - Each of these shows its hint.
  - `CURRENT ACCOUNT TRANSFER` and `RENT DEPOSIT REFUND` read `Select account`, show no hint, and have `Create entry` disabled.
  - `Unresolved` reads `7`.
- **Create entry (accept).** On `OFFICE RENT FALGUN`, without touching the select, choose `Create entry`. The card shows `Matched` and `100% confidence`, and its resolution panel disappears. `Unresolved` drops by one.
- **Second view.** Choose `Journal entries`. `Entry register` lists the new entry as `JE-<year>-<seq>` with the description `Bank Adjustment BADJ-<year>-<seq>` and status `Posted`. Choose it. Its lines table has these rows:
  - `5300 · Rent Expense | OFFICE RENT FALGUN | NPR 45,000.00 | NPR 0.00`
  - `1020 · Bank — Nabil Bank Current | OFFICE RENT FALGUN | NPR 0.00 | NPR 45,000.00`
- **Override.** On `STAFF SALARY KARTIK`, select `5900 - Other Expenses`. The hint disappears. Choose `Create entry`. The card shows `Matched`, and its journal entry debits `5900 · Other Expenses` `NPR 120,000.00` with no `5200` row.
- **Clear.** On `NEA ELECTRICITY BILL`, select `Select account`. The hint disappears, `Create entry` is disabled, and the line stays `Needs resolution`.
- **API view.** In the same browser context, call `page.request.get('/api/v1/statements/<id>/lines', …)` with the app's own `Authorization` and `X-Organization-Id` headers (capture them from one of the app's requests). It returns `suggestedAccount` `{ id, code: "5300", name: "Rent Expense" }` on `OFFICE RENT FALGUN` before its entry is created. It returns `null` on `CURRENT ACCOUNT TRANSFER`, `RENT DEPOSIT REFUND` and any `matched` line.

### B. Match Suggestions, Match selected, Ignore, Reconcile (journal entries first)

Ready-made journey: `journeys/resolve-and-reconcile.mjs`. It drives every step below and asserts the rent line's Category Suggestion after the reject, before any reload.

Preconditions:

- A fresh organization. Do not add the bank account yet.
- On `Journal entries`, in `Manual journal voucher`, fill `Entry date`, `Narration`, `Line 1 account`, `Line 1 debit`/`Line 1 credit`, `Line 2 account` and `Line 2 debit`/`Line 2 credit`, then choose `Post journal`. Each post shows the toast `Journal posted` with its `JE-<year>-<seq>`. Post these, with T = today:
  1. T-5: `1020 · Bank — Nabil Bank Current` debit 50000, `3100 · Owner's Capital` credit 50000.
  2. T-4: 1020 debit 20000, `4900 · Other Income` credit 20000.
  3. T-14: `1010 · Cash in Hand` debit 3000, 1020 credit 3000.
  4. T-12: `1030 · Bank — NIC Asia Savings` debit 1000, 1020 credit 1000.
  5. T-3: `5300 · Rent Expense` debit 45000, 1020 credit 45000.
- Then add bank account 1020 with `Opening balance` `0`, and import:

```
Date,Description,Reference,Debit,Credit,Balance
<T-5>,CASH DEPOSIT COUNTER,,0,50000,50000
<T-4>,CHEQUE DEPOSIT,,0,20000,70000
<T-3>,OFFICE RENT KARTIK,,45000,0,25000
<T-2>,ATM WITHDRAWAL,,3000,0,22000
<T-2>,NABIL SERVICE CHARGE,,500,0,21500
<T-1>,OWN ACCOUNT TRANSFER,,1000,0,20500
```

- **Import result.** The strip reads `6 lines imported`, `0 auto-matched`, `3 suggested`, `3 unmatched`.
  - `CASH DEPOSIT COUNTER`, `CHEQUE DEPOSIT` and `OFFICE RENT KARTIK` show `Suggested match` and `80% confidence`, with `Confirm match` and `Reject suggestion`.
  - The footer reads `Book NPR 21,000.00`, `Bank NPR 20,500.00`, `Difference NPR (500.00)`, `Unresolved 6`, and `Prepare reconciliation` is disabled.
  - `NABIL SERVICE CHARGE` starts on `5500 - Bank Charges`.
- **Create entry.** On `NABIL SERVICE CHARGE`, choose `Create entry`. It shows `Matched` and `100% confidence`. The footer now reads `Book NPR 20,500.00`, `Difference NPR 0.00`, `Unresolved 5`.
- **Confirm.** On `CASH DEPOSIT COUNTER`, choose `Confirm match`. It shows `Matched` and `100% confidence`.
- **Reject.** On `CHEQUE DEPOSIT` and on `OFFICE RENT KARTIK`, choose `Reject suggestion`. Each card goes back to `Needs resolution` with the resolution panel. Without a reload, `OFFICE RENT KARTIK` (a keyword debit) now starts on `5300 - Rent Expense` with `Suggested by rule: 5300 - Rent Expense`. `CHEQUE DEPOSIT` (a credit) reads `Select account`.
- **Match selected.** On each rejected line, and on `ATM WITHDRAWAL`, select its voucher in `Ledger movement for <description>`, then choose `Match selected`. The options read `JE-<year>-<seq> - <date>`: voucher 2 for the cheque, voucher 5 for the rent, voucher 3 for the ATM line. Each card shows `Matched`.
- **Ignore.** On `OWN ACCOUNT TRANSFER`, fill `Ignore reason for OWN ACCOUNT TRANSFER` with `Internal transfer to NIC Asia`, then choose `Ignore line`. The card shows `Ignored` and the reason. The footer reads `Difference NPR 0.00` and `Unresolved 0`, and `Prepare reconciliation` is enabled.
- **Reconcile.** Choose `Prepare reconciliation`. The button becomes `Complete reconciliation`, which is enabled. Choose it. The toast `Reconciliation completed` appears and the button reads `Completed`. After a reload, the five matched cards show `Reconciled`.
- **Proof.** Before and after each action, run `h.aria(<name>, page.locator('#statement-lines-panel'))` and `h.shot(<name>)`.

## Gotchas

- Matching runs only at import. Journal entries posted after an import never produce Match Suggestions for it.
- A manual journal voucher has no document number or party, so its best score is 80% (same day). It is always a Match Suggestion, never auto-matched.
- After any line action the page re-reads the statement lines. For a moment the card shows the action's response, which has no `suggestedAccount`, so wait for the hint rather than reading the select immediately.
- Once the user changes the `Other account` select (even back to `Select account`), the suggestion does not return for that line until the page reloads or remounts.
- The `Ledger movement` dropdown lists every bank journal line from the newest 20 entries, without filtering. That includes lines already matched. Picking one of those shows the toast `Could not update statement line`.
- `Other account` lists every active account except the bank's own ledger account, not only expenses.
- A `Suggested match` line has no `Other account` select or `Ignore line`. Reject the suggestion first.
- A failed action shows a toast titled `Could not update statement line` with the API message, for example `No fiscal year covers <date>`. The line keeps its status.
- After `Complete reconciliation` the cards still show `Matched` until the page reloads.
- The footer is not a landmark. Read it with `page.locator('.reconciliation-footer')`. A negative difference renders in parentheses, `NPR (500.00)`.
- To scope a card, match its description heading exactly: `page.locator('article.statement-line', { has: page.locator('strong', { hasText: /^OFFICE RENT KARTIK$/ }) })`.
