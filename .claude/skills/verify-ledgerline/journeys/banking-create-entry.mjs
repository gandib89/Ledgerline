// Banking: add a bank account, import a CSV, resolve an unmatched bank debit by
// creating an entry against another account. Run with drive.mjs.
import assert from 'node:assert/strict';

// A new org gets only the fiscal year containing today, so date lines today
// and yesterday (a date outside it makes create-entry fail with no_fiscal_year).
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const CSV = [
  'Date,Description,Reference,Debit,Credit,Balance',
  `${day(-1)},NABIL SERVICE CHARGE,FEE-01,250,0,99750`,
  `${day(0)},OFFICE RENT FALGUN,CHQ-114,45000,0,54750`,
].join('\n');

export default async function ({ page, h }) {
  await h.registerWithOrganization();
  await page.getByRole('link', { name: 'Banking' }).click();

  await page.getByRole('button', { name: 'New bank account' }).click();
  const drawer = page.getByRole('dialog', { name: 'New bank account' });
  await drawer.getByLabel('Ledger account').selectOption({ label: '1020 · Bank — Nabil Bank Current' });
  await drawer.getByLabel('Bank name').fill('Nabil Bank');
  await drawer.getByLabel('Account number (masked)').fill('****4321');
  await drawer.getByLabel('Opening balance').fill('100000');
  await drawer.getByRole('button', { name: 'Add bank account' }).click();
  await page.getByLabel('Bank account').waitFor();
  h.note('bank account added');

  await page.getByLabel('Bank statement CSV').setInputFiles({ name: 'verify.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV) });
  await page.getByRole('button', { name: 'Import statement' }).click();
  await page.getByText('2 lines imported').waitFor();
  await page.getByText('2 unmatched').waitFor();
  h.note('imported: 2 lines, 2 unmatched');

  const rent = page.locator('article.statement-line', { hasText: 'OFFICE RENT FALGUN' });
  await rent.getByText('Needs resolution').waitFor();
  const rentAccount = rent.getByLabel('Other account for OFFICE RENT FALGUN');
  h.note(`rent line Other account before: "${await rentAccount.locator('option:checked').textContent()}"`);
  await h.aria('unmatched', page.locator('#statement-lines-panel'));
  await h.shot('unmatched');

  await rentAccount.selectOption({ label: '5300 - Rent Expense' });
  await rent.getByRole('button', { name: 'Create entry' }).click();
  await rent.getByText('Matched').waitFor();
  assert.equal(await rent.getByRole('button', { name: 'Create entry' }).count(), 0);
  h.note('rent line matched after Create entry with 5300 - Rent Expense');

  await h.aria('after-create-entry', page.locator('#statement-lines-panel'));
  await h.shot('after-create-entry');

  // Second view: the posted journal entry.
  await page.getByRole('link', { name: 'Journal entries' }).click();
  await page.getByRole('heading', { name: 'Journal entries' }).waitFor();
  await page.getByRole('button', { name: /Bank Adjustment BADJ-/ }).first().click();
  const rentRow = page.getByRole('row', { name: /5300 · Rent Expense/ });
  await rentRow.waitFor();
  assert.match(await rentRow.textContent(), /OFFICE RENT FALGUN.*45,000\.00/);
  await h.aria('journal-entries');
  await h.shot('journal-entries');
  h.note('journal entry for OFFICE RENT FALGUN visible on Journal entries');

  await page.getByRole('link', { name: 'Chart of accounts' }).click();
  await page.getByRole('heading', { name: 'Chart of accounts' }).waitFor();
  await page.getByText('Rent Expense').first().waitFor();
  h.note('Chart of accounts lists Rent Expense');
}
