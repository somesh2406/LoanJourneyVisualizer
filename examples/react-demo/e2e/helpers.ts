import { expect, type Page } from '@playwright/test';

/** Collects console errors and uncaught exceptions for the whole test. */
export function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  return {
    errors,
    expectNone: () => expect(errors, errors.join('\n')).toEqual([]),
  };
}

export const camera = (page: Page) =>
  page.locator('.ljv-full .ljv-grid').first().evaluate((el: HTMLElement) => ({
    x: parseFloat(el.style.getPropertyValue('--ljv-cam-x')),
    y: parseFloat(el.style.getPropertyValue('--ljv-cam-y')),
    z: parseFloat(el.style.getPropertyValue('--ljv-cam-z')),
  }));

export const zoomLabel = (page: Page) => page.getByRole('button', { name: /^Zoom \d+ percent/ }).first();

export async function openScenario(page: Page, id: string, extra = '') {
  await page.goto(`/?scenario=${id}&theme=dark${extra}`);
  await expect(page.getByRole('region', { name: /journey/i }).first()).toBeVisible();
}
