import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { contrastOverScenery, unlock } from './helpers';

const scan = (page: Page) =>
  new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();

const pages = [
  '/',
  '/story/',
  '/blog/',
  '/blog/the-certificate-renewed/',
  '/blog/from-failing-pipelines-to-owning-my-first-rollout/',
  '/blog/from-scratch-to-consulting-agency/',
  '/resume/',
  '/after-hours/',
  '/after-hours/the-key-stayed-behind/',
];

for (const path of pages) {
  test(`${path} has no axe violations`, async ({ page }) => {
    await page.goto(path);
    const { violations } = await scan(page);
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual(
      [],
    );
  });
}

test('the open section at night has no axe violations', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await unlock(page);
  let { violations } = await scan(page);
  expect(violations.map((v) => v.id)).toEqual([]);
  await page.getByRole('link', { name: 'The certificate renewed. The key stayed behind.' }).click();
  ({ violations } = await scan(page));
  expect(violations.map((v) => v.id)).toEqual([]);
});

test('the open recruiter dialog has no axe violations', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Me in 30 seconds' }).click();
  await page.waitForTimeout(300);
  const { violations } = await scan(page);
  expect(violations.map((v) => v.id)).toEqual([]);
});

test.describe('text over the photograph', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  // Normal text needs 4.5:1 and large text 3:1, measured against the brightest part of the
  // photograph behind each element, through the glass.
  const check = (ratios: Record<string, number>, large: string[]) => {
    for (const [selector, ratio] of Object.entries(ratios)) {
      expect(ratio, selector).toBeGreaterThanOrEqual(large.includes(selector) ? 3 : 4.5);
    }
  };

  test('the day landing is legible', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const selectors = ['.hero h1', '.hero__sub', '.wordmark', '.terminal__prompt'];
    if (await page.locator('.site-nav a').first().isVisible()) selectors.push('.site-nav a');
    else selectors.push('.menu-toggle');
    check(await contrastOverScenery(page, selectors), ['.hero h1']);
  });

  test('the night landing is legible', async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem('night-owl:unlocked', '1');
      sessionStorage.setItem('night-owl:last-world', 'night');
    });
    await page.goto('/after-hours/');
    await page.evaluate(() => document.fonts.ready);
    const selectors = ['.night-world h1', '.first-view__link', '.wordmark', '.terminal__prompt'];
    check(await contrastOverScenery(page, selectors), ['.night-world h1']);
  });

  test('a reading page is legible at the brightest moment of the sunrise', async ({ page }) => {
    await page.goto('/blog/');
    await page.evaluate(() => {
      const layer = document.querySelector('[data-scenery]')!;
      const glow = document.createElement('div');
      glow.className = 'scenery__dawn';
      glow.style.opacity = '1';
      layer.querySelector('[data-tint]')!.before(glow);
      return document.fonts.ready;
    });
    check(
      await contrastOverScenery(page, [
        '.page__title',
        '.page__lede',
        '.post-item h2',
        '.post-item__meta',
      ]),
      ['.page__title', '.post-item h2'],
    );
  });
});
