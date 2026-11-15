# Feature file: Category Suggestions for unmatched bank debits

Spec: [spec.md](./spec.md). The spec wins wherever the two disagree.

## Feature: Statement line resolution (changed)

- Shared feature file in the verification skill: `.claude/skills/verify-ledgerline/features/statement-line-resolution.md` (existing).
- Replaces: the earlier Day 5 banking work (already built, outside mateto) showed every unmatched line's `Other account for <description>` select on `Select account`. This spec replaces that for unmatched debits whose description matches a rule: the select starts on the suggested account and shows a hint. Lines with no matching rule keep the old behaviour.

### Setup (through the UI, as a fresh user and organization)

1. Run `h.registerWithOrganization()`, open `Banking`, and add bank account `1020 · Bank — Nabil Bank Current`, `Nabil Bank`, `****4321`, opening balance `500000`.
2. Import this CSV. `<Y>` is yesterday and `<T>` is today, both `YYYY-MM-DD`:

```
Date,Description,Reference,Debit,Credit,Balance
<Y>,NABIL SERVICE CHARGE,FEE-01,250,0,499750
<Y>,OFFICE RENT FALGUN,CHQ-114,45000,0,454750
<Y>,STAFF SALARY KARTIK,PAY-11,120000,0,334750
<T>,NEA ELECTRICITY BILL,NEA-778,3200,0,331550
<T>,CURRENT ACCOUNT TRANSFER,TRF-09,10000,0,321550
<T>,RENT DEPOSIT REFUND,DEP-02,0,20000,341550
<T>,SALARY ADVANCE FEE,FEE-02,500,0,341050
```

3. The import summary reads `7 lines imported` and `7 unmatched`.

### Expected results

| Line | Status shown | `Other account for <line>` shows | Hint text on that line |
|---|---|---|---|
| NABIL SERVICE CHARGE | Needs resolution | `5500 - Bank Charges` | `Suggested by rule: 5500 - Bank Charges` |
| OFFICE RENT FALGUN | Needs resolution | `5300 - Rent Expense` | `Suggested by rule: 5300 - Rent Expense` |
| STAFF SALARY KARTIK | Needs resolution | `5200 - Salaries & Wages` | `Suggested by rule: 5200 - Salaries & Wages` |
| NEA ELECTRICITY BILL | Needs resolution | `5400 - Utilities` | `Suggested by rule: 5400 - Utilities` |
| CURRENT ACCOUNT TRANSFER | Needs resolution | `Select account` | none ("RENT" inside "CURRENT" is not a whole word) |
| RENT DEPOSIT REFUND | Needs resolution | `Select account` | none (money in, a credit) |
| SALARY ADVANCE FEE | Needs resolution | `5500 - Bank Charges` | `Suggested by rule: 5500 - Bank Charges` (the Bank Charges rule is checked before Salaries) |

- No line's status changed on import. No line shows `Matched` and no journal entry exists until the user chooses `Create entry`. `Unresolved` in the footer reads `7`.
- `Create entry` is enabled on the five suggested lines and disabled on `CURRENT ACCOUNT TRANSFER` and `RENT DEPOSIT REFUND`.

### Accepting a suggestion

- On `OFFICE RENT FALGUN`, choose `Create entry` without touching the select. The card shows `Matched`, and `Unresolved` reads `6`.
- On `Journal entries`, the new `Bank Adjustment BADJ-…` entry has the rows `5300 · Rent Expense | OFFICE RENT FALGUN | NPR 45,000.00 | NPR 0.00` and `1020 · Bank — Nabil Bank Current | OFFICE RENT FALGUN | NPR 0.00 | NPR 45,000.00`.

### Overriding a suggestion

- On `STAFF SALARY KARTIK`, change the select to `5900 - Other Expenses`. The hint `Suggested by rule: 5200 - Salaries & Wages` disappears from that line. Choose `Create entry`. The card shows `Matched`.
- On `Journal entries`, that entry has `5900 · Other Expenses` debited `NPR 120,000.00`, and no `5200 · Salaries & Wages` row.

### Clearing a suggestion

- On `NEA ELECTRICITY BILL`, change the select to `Select account`. The hint disappears and `Create entry` is disabled. The line stays `Needs resolution`.

### API view

- `GET /api/v1/statements/<id>/lines`, as the same user with `X-Organization-Id` set to the new organization, returns `suggestedAccount` `{ id, code: "5300", name: "Rent Expense" }` on `OFFICE RENT FALGUN` before its entry is created, and `null` on `CURRENT ACCOUNT TRANSFER`, `RENT DEPOSIT REFUND`, and on any line that is already `matched`. The returned `id` equals the id of account `5300` in that organization's `GET /api/v1/accounts`.
