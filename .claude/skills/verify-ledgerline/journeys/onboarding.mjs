import assert from 'node:assert/strict';

export default async function ({ page, h }) {
  const email = `verify-${h.runId}b@example.test`;
  await page.goto('/login');
  await page.getByRole('link', { name: 'Create an account' }).click();
  await page.waitForURL('**/register');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('short');
  await page.getByLabel('Confirm password').fill('short');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByText('Password must be at least 8 characters').waitFor();
  await page.getByLabel('Password', { exact: true }).fill('Verify@2026');
  await page.getByLabel('Confirm password').fill('Verify@2027');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByText('Passwords must match').waitFor();
  h.note('password checks: short and mismatch messages shown');
  await h.shot('password-errors');

  await page.getByLabel('Confirm password').fill('Verify@2026');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL('**/dashboard');
  await page.getByRole('heading', { name: 'Create your first organization' }).waitFor();
  await page.getByText('No fiscal year').waitFor();
  assert.equal(await page.getByLabel('Active organization').count(), 0);
  h.note('after register: /dashboard, first-org card, "No fiscal year", no Active organization select');
  await h.shot('first-org-card');

  await page.getByLabel('Organization name').fill(`Verify Org ${h.runId}b`);
  await page.getByRole('button', { name: 'Create organization' }).click();
  await page.getByText('Organization created').first().waitFor();
  await page.getByLabel('Active organization').waitFor();
  const badge = await page.getByText(/^FY \d{4}\/\d{2}$/).first().textContent();
  h.note(`toast "Organization created"; badge ${badge}`);

  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill('Verify@2026');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByLabel('Active organization').waitFor();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.goto('/register');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('Verify@2026');
  await page.getByLabel('Confirm password').fill('Verify@2026');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByText('Email already registered').waitFor();
  h.note('reused email: "Email already registered"');
  await h.shot('email-taken');
}
