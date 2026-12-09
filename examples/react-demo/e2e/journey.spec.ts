import { expect, test } from '@playwright/test';
import { camera, openScenario, trackErrors, zoomLabel } from './helpers';

test.describe('journey canvas', () => {
  test('renders all stages and opens on the current stage', async ({ page }) => {
    const errs = trackErrors(page);
    await openScenario(page, 'in-progress');
    const canvas = page.getByRole('region', { name: /journey/i });
    await expect(canvas.getByRole('button', { name: /^Stage \d+ of 9:/ })).toHaveCount(9);
    const current = canvas.getByRole('button', { name: /Loan Confirmation.*current position/ });
    const box = (await current.boundingBox())!;
    const frame = (await page.locator('.ljv-frame').boundingBox())!;
    // the current stage is fully inside the canvas on load
    expect(box.x).toBeGreaterThanOrEqual(frame.x);
    expect(box.y).toBeGreaterThanOrEqual(frame.y);
    expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width);
    expect(box.y + box.height).toBeLessThanOrEqual(frame.y + frame.height);
    errs.expectNone();
  });

  test('wheel pans, ctrl+wheel zooms around the pointer, drag pans without selecting', async ({ page }) => {
    await openScenario(page, 'sent-back');
    const frame = (await page.locator('.ljv-frame').boundingBox())!;
    const cx = frame.x + frame.width * 0.6;
    const cy = frame.y + frame.height * 0.45;
    await page.mouse.move(cx, cy);
    const before = await camera(page);
    await page.mouse.wheel(0, 240);
    await expect.poll(async () => (await camera(page)).y).toBeLessThan(before.y);

    const z0 = (await camera(page)).z;
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -300);
    await page.keyboard.up('Control');
    await expect.poll(async () => (await camera(page)).z).toBeGreaterThan(z0);

    // drag that starts on a stage pans instead of opening it
    await page.getByRole('button', { name: 'Go to current stage' }).click();
    await page.waitForTimeout(700);
    const stage = page.getByRole('button', { name: /Stage 3 of 9: Approval & Tele-Verification/ });
    const sb = (await stage.boundingBox())!;
    const px = sb.x + sb.width / 2;
    const py = sb.y + 40;
    expect(await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.closest('[data-ljv-node]')?.getAttribute('data-ljv-node'), [px, py])).toBe('approval_tvr');
    const startX = (await camera(page)).x;
    await page.mouse.move(px, py);
    await page.mouse.down();
    await page.mouse.move(px - 200, py, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => (await camera(page)).x).toBeLessThan(startX - 100);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('fit to view shows every stage inside the canvas', async ({ page }) => {
    await openScenario(page, 'completed');
    await page.getByRole('button', { name: 'Fit journey to view' }).click();
    await page.waitForTimeout(700);
    const frame = (await page.locator('.ljv-frame').boundingBox())!;
    const nodes = page.locator('.ljv-node');
    for (let i = 0; i < (await nodes.count()); i++) {
      const b = (await nodes.nth(i).boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(frame.x - 1);
      expect(b.x + b.width).toBeLessThanOrEqual(frame.x + frame.width + 1);
    }
  });

  test('toolbar zoom buttons and the keyboard change zoom', async ({ page }) => {
    await openScenario(page, 'in-progress');
    const label = zoomLabel(page);
    const start = await label.innerText();
    await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
    await expect(label).not.toHaveText(start);
    await page.getByRole('region', { name: /journey/i }).focus();
    const z1 = (await camera(page)).z;
    await page.keyboard.press('-');
    await expect.poll(async () => (await camera(page)).z).toBeLessThan(z1);
  });

  test('details drawer: open, tabs, Escape, focus restored', async ({ page }) => {
    await openScenario(page, 'sent-back');
    const stage = page.getByRole('button', { name: /Stage 4 of 9: Sanction/ });
    await stage.click();
    const dialog = page.getByRole('dialog', { name: 'Sanction' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('tab', { name: /Rework/ }).click();
    await expect(dialog.getByText(/rent agreement is missing/).first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(stage).toBeFocused();
  });

  test('replay steps through events and syncs the timeline', async ({ page }) => {
    const errs = trackErrors(page);
    await openScenario(page, 'sent-back');
    await page.getByRole('button', { name: /^Replay/ }).first().click();
    const bar = page.getByRole('group', { name: 'Replay controls' });
    await expect(bar).toBeVisible();
    await bar.getByRole('radio', { name: '4×' }).click();
    await expect.poll(async () => Number(await bar.getByRole('slider').inputValue()), { timeout: 10_000 }).toBeGreaterThan(2);
    await bar.getByRole('button', { name: 'Pause replay' }).click();
    const step = Number(await bar.getByRole('slider').inputValue());
    await bar.getByRole('button', { name: 'Next event' }).click();
    await expect(bar.getByRole('slider')).toHaveValue(String(step + 1));
    await expect(page.locator('.ljv-tl-item[data-active]')).toHaveCount(1);
    await bar.getByRole('button', { name: /Exit replay/ }).click();
    await expect(bar).toHaveCount(0);
    errs.expectNone();
  });

  test('where-is-it dialog explains the position in words', async ({ page }) => {
    await openScenario(page, 'in-progress');
    await page.getByRole('button', { name: /Where is it/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Where is it?' });
    await expect(dialog.getByText('Currently at')).toBeVisible();
    await expect(dialog.getByText(/Loan Confirmation/).first()).toBeVisible();
  });

  test('theme toggle and reduced motion are applied to the SDK root', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openScenario(page, 'in-progress');
    await expect(page.locator('.ljv-full')).toHaveAttribute('data-motion', 'reduced');
    await expect(page.locator('.ljv-full')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: /Switch to light theme/ }).click();
    await expect(page.locator('.ljv-full')).toHaveAttribute('data-theme', 'light');
    const bg = await page.locator('.ljv-full .ljv-frame').evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg).toBe('rgb(245, 247, 251)');
  });

  test('panning does not re-render nodes', async ({ page }) => {
    await openScenario(page, 'completed');
    const nodes = await page.locator('.ljv-node').count();
    expect(nodes).toBe(9);
    // Count DOM mutations inside the world while panning with the wheel.
    await page.evaluate(() => {
      const w = window as unknown as { __mut: number };
      w.__mut = 0;
      const world = document.querySelector('.ljv-world')!;
      // The camera writes only the world's own transform; nothing beneath it may change.
      new MutationObserver((list) => (w.__mut += list.filter((r) => r.target !== world).length)).observe(world, { subtree: true, childList: true, attributes: true, characterData: true });
    });
    const frame = (await page.locator('.ljv-frame').boundingBox())!;
    await page.mouse.move(frame.x + frame.width / 2, frame.y + frame.height / 2);
    const t0 = Date.now();
    for (let i = 0; i < 30; i++) await page.mouse.wheel(40, 20);
    await page.waitForTimeout(300);
    const elapsed = Date.now() - t0;
    expect(await page.evaluate(() => (window as unknown as { __mut: number }).__mut)).toBe(0);
    test.info().annotations.push({ type: 'perf', description: `30 wheel pans on ${nodes} stages: ${elapsed} ms` });
  });
});

/** The dialog is visible and is what a click at its centre actually hits (not hidden under the canvas). */
async function expectDialogOnTop(page: import('@playwright/test').Page, name: string) {
  const dialog = page.getByRole('dialog', { name });
  await expect(dialog).toBeVisible();
  await page.waitForTimeout(400); // entry animation
  const onTop = await dialog.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(60, r.height / 2));
    return el.contains(hit);
  });
  expect(onTop).toBe(true);
}

test.describe('details dialog when the journey is maximized', () => {
  test('fullscreen: clicking a stage opens its details on top', async ({ page }) => {
    await openScenario(page, 'in-progress');
    await page.getByRole('button', { name: 'Enter fullscreen' }).click();
    await expect(page.locator('.ljv-full[data-fullscreen]')).toHaveCount(1);
    await page.getByRole('button', { name: 'Go to current stage' }).click();
    await page.waitForTimeout(700);
    await page.getByRole('button', { name: /Loan Confirmation.*current position/ }).click();
    await expectDialogOnTop(page, 'Loan Confirmation');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('.ljv-full[data-fullscreen]')).toHaveCount(1);
  });

  test('card "Open journey" view: clicking a stage opens its details on top', async ({ page }) => {
    await page.goto('/?view=portfolio&theme=dark');
    await page.getByRole('button', { name: /Open journey/ }).first().click();
    const full = page.getByRole('dialog').first();
    await full.getByRole('button', { name: 'Go to current stage' }).click();
    await page.waitForTimeout(700);
    await full.getByRole('button', { name: /Loan Confirmation.*current position/ }).click();
    await expectDialogOnTop(page, 'Loan Confirmation');
  });
});
