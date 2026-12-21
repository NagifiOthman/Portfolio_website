import { expect, test, type Page } from '@playwright/test';
import {
  crossings,
  expectDaylight,
  expectLocked,
  expectNight,
  homeLink,
  openTab,
  recordCrossings,
  resetCrossings,
  run,
  terminalInput,
  terminalLog,
  unlock,
} from './helpers';

const html = (page: Page) => page.locator('html');
const nightTitle = (page: Page) => page.getByRole('heading', { name: 'After Hours', level: 1 });
const gate = (page: Page) => page.getByRole('heading', { name: 'Locked, for now.' });

/** Unlock, let nightfall finish, then forget the crossings recorded so far. */
async function inside(page: Page): Promise<void> {
  await page.goto('/');
  await unlock(page);
  await expectNight(page);
  await resetCrossings(page);
}

test.describe('night follows the visit', () => {
  test.beforeEach(async ({ page }) => {
    await recordCrossings(page);
  });

  test('a locked click gives terminal feedback and changes nothing else', async ({ page }) => {
    await page.goto('/');
    await openTab(page, /For Tech Nerds Only/);
    await expect(terminalLog(page)).toContainText('Access denied.');
    await expect(html(page)).not.toHaveAttribute('data-world', 'night');
    expect(await crossings(page)).toEqual([]);
  });

  test('the same lake by day and by night, with a moon and stars only at night', async ({
    page,
  }) => {
    await page.goto('/');
    const night = page.locator('[data-night]');
    await expect(night).toBeHidden();
    await inside(page);
    await expect(night).toBeVisible();
    await expect(night).toHaveCSS('opacity', '1');
    await expect(page.locator('.scenery__moon')).toBeVisible();
    expect(await page.locator('.scenery__stars circle').count()).toBeGreaterThan(20);
  });

  test('leaving raises the sun over three to four seconds, then locks up', async ({ page }) => {
    await inside(page);
    await homeLink(page).click();
    await page.waitForURL('/', { waitUntil: 'domcontentloaded' });
    await expect(html(page)).toHaveAttribute('data-dawn', '');
    const started = Date.now();
    await expect(page.locator('.scenery__sun')).toHaveCount(1);
    await expectDaylight(page);
    expect(Date.now() - started).toBeGreaterThan(2500);
    expect(await crossings(page)).toContain('data-dawn');
    await expectLocked(page);
  });

  test('the sunrise can be skipped', async ({ page }) => {
    await inside(page);
    await homeLink(page).click();
    await page.waitForURL('/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Skip animation' }).click();
    await expect(html(page)).not.toHaveAttribute('data-dawn', '', { timeout: 500 });
    await expect(page.getByRole('button', { name: 'Skip animation' })).toHaveCount(0);
    await expectDaylight(page);
  });

  test('moving between daytime pages never replays the sunrise', async ({ page }) => {
    await inside(page);
    await homeLink(page).click();
    await page.waitForURL('/');
    await expectDaylight(page);
    await resetCrossings(page);
    await openTab(page, 'Blog');
    await page.waitForURL('**/blog/');
    await expectDaylight(page);
    await homeLink(page).click();
    await page.waitForURL('/');
    await expectDaylight(page);
    expect(await crossings(page)).toEqual([]);
  });

  test('a refresh shows the final theme without animating', async ({ page }) => {
    await inside(page);
    await page.reload();
    await expectNight(page);
    await expect(nightTitle(page)).toBeVisible();
    await homeLink(page).click();
    await page.waitForURL('/');
    await expectDaylight(page);
    await resetCrossings(page);
    await page.reload();
    await expectDaylight(page);
    expect(await crossings(page)).toEqual([]);
  });

  test('a typed address shows the final theme without animating, and locks up', async ({
    page,
  }) => {
    await inside(page);
    await page.goto('/');
    await expectDaylight(page);
    await expectLocked(page);
    await page.goto('/after-hours/');
    await expect(gate(page)).toBeVisible();
    await expectDaylight(page);
    expect(await crossings(page)).toEqual([]);
  });

  test('Back plays the sunrise and locks; Forward meets the puzzle again', async ({ page }) => {
    await inside(page);
    await page.goBack();
    await expect(page).toHaveURL('/');
    await expectDaylight(page);
    expect(await crossings(page)).toContain('data-dawn');
    await expectLocked(page);
    await resetCrossings(page);

    await page.goForward();
    await expect(page).toHaveURL('/after-hours/');
    await expect(gate(page)).toBeVisible();
    await expectDaylight(page);
    expect(await crossings(page)).toEqual([]);
  });

  test('quick repeated navigation leaves no stale sunrise behind', async ({ page }) => {
    await inside(page);
    await homeLink(page).click();
    await page.waitForURL('/', { waitUntil: 'domcontentloaded' });
    await openTab(page, 'Blog');
    await page.waitForURL('**/blog/');
    await expectDaylight(page);
    await page.goBack();
    await expect(page).toHaveURL('/');
    await expectDaylight(page);
    await page.goBack();
    await expect(page).toHaveURL('/after-hours/');
    await expectDaylight(page);
    await expect(gate(page)).toBeVisible();
  });

  test('the sunrise never takes focus, moves content or blocks input', async ({ page }) => {
    await inside(page);
    await homeLink(page).click();
    await page.waitForURL('/', { waitUntil: 'domcontentloaded' });
    await expect(html(page)).toHaveAttribute('data-dawn', '');
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
    const title = page.getByRole('heading', { level: 1 });
    const before = await title.boundingBox();

    // While the sun is still up, the terminal answers.
    await terminalInput(page).click();
    await run(page, 'whoami');
    await expect(terminalLog(page)).toContainText('Othman Nagifi.');

    await expectDaylight(page);
    expect(await title.boundingBox()).toEqual(before);
  });

  test('with reduced motion both ways apply at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await inside(page);
    await homeLink(page).click();
    await page.waitForURL('/');
    await expectDaylight(page);
    await expect(page.getByRole('button', { name: 'Skip animation' })).toHaveCount(0);
    expect(await crossings(page)).toEqual([]);
  });

  test('reading pages sit behind deeper glass than the landing pages', async ({ page }) => {
    await page.goto('/blog/');
    await expect(page.locator('[data-deep-tint]')).toHaveCSS('opacity', '1');
    await page.goto('/');
    await expect(page.locator('[data-deep-tint]')).toHaveCSS('opacity', '0');
  });
});
