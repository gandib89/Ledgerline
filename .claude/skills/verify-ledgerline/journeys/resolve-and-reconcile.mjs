import assert from 'node:assert/strict';

const day = (o) => new Date(Date.now() + o * 86400000).toISOString().slice(0, 10);
const posted = {};

async function voucher(page, h, key, date, narration, [a1, d1, c1], [a2, d2, c2]) {
  await page.getByLabel('Entry date').fill(date);
  await page.getByLabel('Narration').fill(narration);
  await page.getByLabel('Line 1 account').selectOption({ label: a1 });
  await page.getByLabel('Line 1 debit').fill(d1); await page.getByLabel('Line 1 credit').fill(c1);
  await page.getByLabel('Line 2 account').selectOption({ label: a2 });
  await page.getByLabel('Line 2 debit').fill(d2); await page.getByLabel('Line 2 credit').fill(c2);
  await page.getByRole('button', { name: 'Post journal' }).click();
  const toast = page.getByText('Journal posted').last();
  await toast.waitFor();
  const n = Object.keys(posted).length + 1;
  posted[key] = `JE-2083-${String(n).padStart(4, '0')}`;
  await page.getByText(posted[key]).first().waitFor();
  h.note(`posted ${key} ${posted[key]} ${date} ${narration}`);
}

const card = (page, desc) => page.locator('article.statement-line', { has: page.locator('strong', { hasText: new RegExp(`^${desc}$`) }) });
const footer = async (page) => (await page.locator('.reconciliation-footer').innerText()).replace(/\s+/g, ' ');

export default async function ({ page, h }) {
  await h.registerWithOrganization();
  await page.getByRole('link', { name: 'Journal entries' }).click();
  await page.getByRole('heading', { name: 'Journal entries' }).waitFor();
  const bank = '1020 · Bank — Nabil Bank Current';
  await voucher(page, h, 'A', day(-5), 'Counter deposit', [bank, '50000', ''], ['3100 · Owner\'s Capital', '', '50000']);
  await voucher(page, h, 'B', day(-4), 'Cheque deposit', [bank, '20000', ''], ['4900 · Other Income', '', '20000']);
  await voucher(page, h, 'C', day(-14), 'Cash withdrawal', ['1010 · Cash in Hand', '3000', ''], [bank, '', '3000']);
  await voucher(page, h, 'D', day(-12), 'Transfer to savings', ['1030 · Bank — NIC Asia Savings', '1000', ''], [bank, '', '1000']);
  await voucher(page, h, 'E', day(-3), 'Office rent', ['5300 · Rent Expense', '45000', ''], [bank, '', '45000']);

  await page.getByRole('link', { name: 'Banking' }).click();
  await page.getByRole('button', { name: 'New bank account' }).click();
  const drawer = page.getByRole('dialog', { name: 'New bank account' });
  await drawer.getByLabel('Ledger account').selectOption({ label: '1020 · Bank — Nabil Bank Current' });
  await drawer.getByLabel('Bank name').fill('Nabil Bank');
  await drawer.getByLabel('Account number (masked)').fill('****4821');
  await drawer.getByLabel('Opening balance').fill('0');
  await drawer.getByRole('button', { name: 'Add bank account' }).click();
  await page.getByLabel('Bank account').waitFor();

  const csv = ['Date,Description,Reference,Debit,Credit,Balance',
    `${day(-5)},CASH DEPOSIT COUNTER,,0,50000,50000`,
    `${day(-4)},CHEQUE DEPOSIT,,0,20000,70000`,
    `${day(-3)},OFFICE RENT KARTIK,,45000,0,25000`,
    `${day(-2)},ATM WITHDRAWAL,,3000,0,22000`,
    `${day(-2)},NABIL SERVICE CHARGE,,500,0,21500`,
    `${day(-1)},OWN ACCOUNT TRANSFER,,1000,0,20500`].join('\n');
  await page.getByLabel('Bank statement CSV').setInputFiles({ name: 'resolution.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await page.getByRole('button', { name: 'Import statement' }).click();
  await page.getByText('6 lines imported').waitFor();
  const strip = (await page.locator('.import-summary').innerText()).replace(/\s+/g, ' ');
  h.note(`import strip: ${strip}`);
  for (const d of ['CASH DEPOSIT COUNTER', 'CHEQUE DEPOSIT', 'OFFICE RENT KARTIK']) {
    const text = (await card(page, d).innerText()).replace(/\s+/g, ' ');
    h.note(`${d}: ${text.match(/Suggested match.*?confidence/)?.[0] ?? text.slice(0, 120)}`);
  }
  h.note(`footer before: ${await footer(page)}`);
  const svc = card(page, 'NABIL SERVICE CHARGE');
  h.note(`service charge select: ${await svc.getByLabel('Other account for NABIL SERVICE CHARGE').locator('option:checked').textContent()}`);
  await h.aria('resolution-before', page.locator('#statement-lines-panel')); await h.shot('resolution-before');

  await svc.getByRole('button', { name: 'Create entry' }).click();
  await svc.getByText('Matched').waitFor();
  h.note(`after create entry: ${(await svc.innerText()).replace(/\s+/g, ' ')} | ${await footer(page)}`);

  const cash = card(page, 'CASH DEPOSIT COUNTER');
  await cash.getByRole('button', { name: 'Confirm match' }).click();
  await cash.getByText('Matched').waitFor();
  h.note(`after confirm: ${(await cash.innerText()).replace(/\s+/g, ' ')}`);

  const cheque = card(page, 'CHEQUE DEPOSIT');
  await cheque.getByRole('button', { name: 'Reject suggestion' }).click();
  await cheque.getByText('Needs resolution').waitFor();
  const rent = card(page, 'OFFICE RENT KARTIK');
  await rent.getByRole('button', { name: 'Reject suggestion' }).click();
  await rent.getByText('Needs resolution').waitFor();
  const rentSel = await rent.getByLabel('Other account for OFFICE RENT KARTIK').locator('option:checked').textContent();
  const rentHint = await rent.getByText(/Suggested by rule/).count();
  h.note(`OBSERVED after rejecting rent debit (no reload): select "${rentSel}", hint count ${rentHint}`);
  await h.shot('after-reject');
  await page.reload();
  await page.getByText('OFFICE RENT KARTIK').first().waitFor();
  const rentSel2 = await rent.getByLabel('Other account for OFFICE RENT KARTIK').locator('option:checked').textContent();
  h.note(`OBSERVED after reload: rent select "${rentSel2}", hint count ${await rent.getByText(/Suggested by rule/).count()}`);
  await h.shot('after-reject-reload');

  const match = async (desc, key) => {
    const c = card(page, desc);
    const sel = c.getByLabel(`Ledger movement for ${desc}`);
    const label = (await sel.locator('option').allTextContents()).find((o) => o.startsWith(posted[key]));
    assert.ok(label, `${posted[key]} not offered on ${desc}`);
    await sel.selectOption({ label });
    await c.getByRole('button', { name: 'Match selected' }).click();
    await c.getByText('Matched').waitFor();
    h.note(`match selected ${desc} -> ${label}`);
  };
  await match('CHEQUE DEPOSIT', 'B');
  await match('OFFICE RENT KARTIK', 'E');
  await match('ATM WITHDRAWAL', 'C');

  const own = card(page, 'OWN ACCOUNT TRANSFER');
  await own.getByLabel('Ignore reason for OWN ACCOUNT TRANSFER').fill('Internal transfer to NIC Asia');
  await own.getByRole('button', { name: 'Ignore line' }).click();
  await own.getByText('Ignored').waitFor();
  await own.getByText('Internal transfer to NIC Asia').waitFor();
  h.note(`footer after all resolved: ${await footer(page)}`);
  await h.aria('resolution-resolved', page.locator('#statement-lines-panel')); await h.shot('resolution-resolved');

  await page.getByRole('button', { name: 'Prepare reconciliation' }).click();
  const complete = page.getByRole('button', { name: 'Complete reconciliation' });
  await complete.waitFor();
  h.note(`complete enabled: ${await complete.isEnabled()}`);
  await complete.click();
  await page.getByText('Reconciliation completed').first().waitFor();
  await page.getByRole('button', { name: 'Completed' }).waitFor();
  h.note('reconciliation completed; button reads Completed');
  await page.reload();
  await card(page, 'CASH DEPOSIT COUNTER').getByText('Reconciled').waitFor();
  h.note(`after reload: ${await page.locator('article.statement-line').getByText('Reconciled').count()} cards Reconciled`);
  await h.shot('reconciled');
}
