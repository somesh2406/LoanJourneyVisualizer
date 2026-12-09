import { expect, test } from '@playwright/test';
import { trackErrors } from './helpers';

test.describe('showcase app', () => {
  test('every scenario renders without errors', async ({ page }) => {
    const errs = trackErrors(page);
    await page.goto('/?theme=dark');
    const items = page.getByRole('complementary', { name: 'Scenarios' }).getByRole('button');
    const count = await items.count();
    expect(count).toBeGreaterThanOrEqual(12);
    for (let i = 0; i < count; i++) {
      const item = items.nth(i);
      const title = (await item.locator('.nav-title').innerText()).trim();
      await item.click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
      await expect(page.locator('.ljv-error')).toHaveCount(0);
    }
    errs.expectNone();
  });

  test('search filters scenarios by reference', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('searchbox').fill('000126');
    const items = page.getByRole('complementary', { name: 'Scenarios' }).getByRole('button');
    await expect(items).toHaveCount(1);
    await expect(items.first()).toContainText('Rejected');
  });

  test('timeline chip focuses the stage in the canvas', async ({ page }) => {
    await page.goto('/?scenario=sent-back');
    await page.getByRole('button', { name: /Show Lead Creation in the journey/ }).first().click();
    await expect(page.getByRole('dialog', { name: 'Lead Creation' })).toBeVisible();
  });

  test('portfolio shows a card per scenario and opens the full journey', async ({ page }) => {
    const errs = trackErrors(page);
    await page.goto('/?view=portfolio&theme=light');
    const cards = page.getByRole('article');
    expect(await cards.count()).toBeGreaterThanOrEqual(11);
    await cards.first().getByRole('button', { name: /Open journey/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('button', { name: /^Stage \d+ of 11:/ })).toHaveCount(11);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    errs.expectNone();
  });
});
