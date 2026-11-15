import assert from 'node:assert/strict';

const day = (o) => new Date(Date.now() + o * 86400000).toISOString().slice(0, 10);
const head = 'Date,Description,Reference,Debit,Credit,Balance';
const csv = (rows) => Buffer.from([head, ...rows].join('\n'));
const good = csv([`${day(-1)},Deposit,REF1,,5000,105000`, `${day(0)},Fee,REF2,200,,104800`]);
const upload = (page, name, buffer) => page.getByLabel('Bank statement CSV').setInputFiles({ name, mimeType: 'text/csv', buffer });

export default async function ({ page, h }) {
  await h.registerWithOrganization();
  await page.getByRole('link', { name: 'Banking' }).click();
  await page.getByRole('heading', { name: 'Statement reconciliation' }).waitFor();
  await page.getByText('No bank account configured').waitFor();
  h.note('empty state: No bank account configured');

  await page.getByRole('button', { name: 'New bank account' }).click();
  const drawer = page.getByRole('dialog', { name: 'New bank account' });
  const options = await drawer.getByLabel('Ledger account').locator('option').allTextContents();
  h.note(`Ledger account options: ${JSON.stringify(options)}`);
  await drawer.getByLabel('Ledger account').selectOption({ label: '1020 · Bank — Nabil Bank Current' });
  await drawer.getByLabel('Bank name').fill('Nabil Bank');
  await drawer.getByLabel('Account number (masked)').fill('****4321');
  await drawer.getByLabel('Opening balance').fill('100000');
  await drawer.getByRole('button', { name: 'Add bank account' }).click();
  await page.getByText('Bank account added').first().waitFor();
  assert.equal(await page.getByLabel('Bank account').locator('option:checked').textContent(), 'Nabil Bank ****4321');
  await page.getByRole('button', { name: 'New bank account' }).click();
  const after = await drawer.getByLabel('Ledger account').locator('option').allTextContents();
  assert.ok(!after.some((o) => o.startsWith('1020')), '1020 still offered');
  h.note(`after adding 1020, options: ${JSON.stringify(after)}`);
  await drawer.getByRole('button', { name: 'Cancel' }).click();

  await upload(page, 'good.csv', good);
  for (const label of ['Date', 'Description', 'Reference', 'Debit', 'Credit', 'Balance']) {
    assert.equal(await page.getByLabel(`${label} column`).locator('option:checked').textContent(), label);
  }
  assert.equal(await page.getByLabel('Signed amount column').locator('option:checked').textContent(), 'Not mapped');
  await page.getByRole('button', { name: 'Import statement' }).click();
  await page.getByText('2 lines imported').waitFor();
  await page.getByText('2 unmatched').waitFor();
  await page.getByText('2 lines are ready for reconciliation.').waitFor();
  const fee = page.locator('article.statement-line', { has: page.locator('strong', { hasText: /^Fee$/ }) });
  await fee.getByText(`${day(0)} · REF2`).waitFor();
  await fee.getByText('Needs resolution').waitFor();
  await h.aria('imported', page.locator('#statement-lines-panel')); await h.shot('imported');
  h.note('import: 2 lines imported, 2 unmatched, toast, lines listed');

  await upload(page, 'good.csv', good);
  await page.getByRole('button', { name: 'Import statement' }).click();
  await page.getByText('0 lines imported').waitFor();
  await page.getByText('2 unmatched').waitFor();
  assert.equal(await page.locator('article.statement-line').count(), 2);
  await h.shot('reimport');
  h.note('re-import same bytes: 0 lines imported, still 2 lines, no error');

  await upload(page, 'nobal.csv', csv([`${day(-1)},Deposit X,REF1,,5000,105000`]));
  await page.getByLabel('Balance column').selectOption({ label: 'Not mapped' });
  await page.getByRole('button', { name: 'Import statement' }).click();
  await page.getByRole('alert').filter({ hasText: 'running balance' }).waitFor();
  h.note(`no balance: alert "${(await page.getByRole('alert').filter({ hasText: 'running balance' }).textContent()).trim()}"`);

  await upload(page, 'bad.csv', csv([`${day(-1)},Good row,R1,,100,100100`, `not-a-date,Bad row,R2,,100,100200`]));
  await page.getByRole('button', { name: 'Import statement' }).click();
  await page.getByRole('alert').filter({ hasText: 'One or more rows failed validation' }).waitFor();
  h.note('bad row: alert "One or more rows failed validation"');

  await page.getByLabel('Date column').selectOption({ label: 'Not mapped' });
  await page.getByRole('button', { name: 'Import statement' }).click();
  await page.getByRole('alert').filter({ hasText: 'Map the date, description, and amount (or debit/credit) columns.' }).waitFor();
  await h.shot('errors');
  h.note('unmapped date: client alert, no request');
}
