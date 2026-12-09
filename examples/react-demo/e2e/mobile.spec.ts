import { expect, test } from '@playwright/test';
import { trackErrors } from './helpers';

test('narrow screens get the compact journey with working details', async ({ page }) => {
  const errs = trackErrors(page);
  await page.goto('/?scenario=rejected&theme=dark');
  const list = page.getByRole('list', { name: 'Journey stages' });
  await expect(list).toBeVisible();
  await expect(list.getByRole('button', { name: /^Stage \d+:/ })).toHaveCount(11);
  await list.getByRole('button', { name: /Stage 6: Credit Underwriting, Rejected/ }).tap();
  await expect(page.getByRole('dialog', { name: 'Credit Underwriting' })).toBeVisible();
  // no horizontal page overflow
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  errs.expectNone();
});
