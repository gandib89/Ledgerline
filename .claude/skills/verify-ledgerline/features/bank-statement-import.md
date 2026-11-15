# Bank statement import

An Owner registers a bank account against a bank ledger account, then imports a CSV bank statement for it. The import is all-or-nothing and reports how many lines were imported, auto-matched, suggested and left unmatched.

## Sub-features

- `import-bank-account` adds a bank account from the `New bank account` drawer.
- `import-csv` uploads a CSV, maps its columns and imports it.
- `import-summary` shows counts for imported, auto-matched, suggested and unmatched lines.

## How to get to it (user POV)

- Choose `Banking` in the primary navigation (`/banking`).

## Driving it with drive.mjs

Preconditions:

- A fresh organization from `h.registerWithOrganization()`, with no bank account yet.

- **Add bank account.** Choose `New bank account`. In the dialog `New bank account`, select `Ledger account` = `1020 · Bank — Nabil Bank Current`, fill `Bank name` = `Nabil Bank`, `Account number (masked)` = `****4321` and `Opening balance` = `100000`, then choose `Add bank account`. The `Bank account` select shows `Nabil Bank ****4321`.
- **Upload CSV.** Use `getByLabel('Bank statement CSV').setInputFiles({ name, mimeType: 'text/csv', buffer })` with the headers `Date,Description,Reference,Debit,Credit,Balance`. The column mapping selects (`Date column`, `Debit column` and so on) appear, prefilled from the header names.
- **Import.** Choose `Import statement`. The summary reads `<n> lines imported`, `<a> auto-matched`, `<s> suggested`, `<u> unmatched`, and the `Statement lines` panel lists every line with its description, date, reference and amount.
- **Proof.** Run `h.aria('imported', page.locator('#statement-lines-panel'))` and `h.shot('imported')`.

## Gotchas

- In the CSV, `Debit` is money out of the bank and `Credit` is money in.
- A brand-new organization has no ledger movements, so every imported line is unmatched (`Needs resolution`) unless documents were posted first.
- Dates outside the organization's fiscal year import fine, but Create entry then fails with `no_fiscal_year`. Use today and yesterday.
- The `New bank account` button shows only for users with organization management rights (the Owner).
