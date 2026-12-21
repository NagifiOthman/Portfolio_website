import { expect, type Page } from '@playwright/test';
import sharp from 'sharp';

/** On narrow screens the links sit behind the menu button. */
export async function openNav(page: Page): Promise<void> {
  const toggle = page.getByRole('button', { name: 'Menu' });
  if (await toggle.isVisible()) await toggle.click();
}

export const terminalInput = (page: Page) =>
  page.getByRole('textbox', { name: 'Terminal command' });
export const terminalLog = (page: Page) => page.getByRole('log', { name: 'Terminal output' });
export const question = (page: Page) => terminalLog(page).locator('.line--question').last();

export async function run(page: Page, command: string): Promise<void> {
  await terminalInput(page).fill(command);
  await terminalInput(page).press('Enter');
}

/** Follow the locked link and answer the puzzle. Ends on /after-hours/ as the owl takes off. */
export async function unlock(page: Page): Promise<void> {
  await openTab(page, /For Tech Nerds Only/);
  await expect(terminalLog(page)).toContainText('Access denied.');
  await run(page, '3');
  // Scripts have run by DOMContentLoaded, so the owl has only just taken off.
  await page.waitForURL('**/after-hours/', { waitUntil: 'domcontentloaded' });
}

/** A real touch drag through the Chrome DevTools protocol, so pointer events have pointerType "touch". */
export async function touchSwipe(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const steps = 10;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  for (let i = 1; i <= steps; i++) {
    const point = {
      x: from.x + ((to.x - from.x) * i) / steps,
      y: from.y + ((to.y - from.y) * i) / steps,
    };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

/**
 * Record every time a page marks a crossing animation (`data-arriving` for nightfall,
 * `data-dawn` for sunrise). Kept in sessionStorage so pages restored from the
 * back/forward cache report too.
 */
export async function recordCrossings(page: Page): Promise<void> {
  await page.addInitScript(() => {
    new MutationObserver((records) => {
      for (const record of records) {
        const el = record.target as Element;
        const name = record.attributeName;
        if (el !== document.documentElement || !name || !el.hasAttribute(name)) continue;
        try {
          const log = sessionStorage.getItem('test:crossings') ?? '';
          sessionStorage.setItem('test:crossings', `${log}${name} `);
        } catch {
          // Storage blocked in this test: nothing to record.
        }
      }
    }).observe(document, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-arriving', 'data-dawn'],
    });
  });
}

export const crossings = (page: Page): Promise<string[]> =>
  page.evaluate(() => (sessionStorage.getItem('test:crossings') ?? '').split(' ').filter(Boolean));

export async function resetCrossings(page: Page): Promise<void> {
  await page.evaluate(() => sessionStorage.removeItem('test:crossings'));
}

/** The settled daylight theme: no night, no sunrise in progress, no sun left behind. */
export async function expectDaylight(page: Page): Promise<void> {
  const html = page.locator('html');
  await expect(html).not.toHaveAttribute('data-dawn', '', { timeout: 6000 });
  await expect(html).not.toHaveAttribute('data-world', 'night');
  await expect(page.locator('.scenery__sun')).toHaveCount(0);
}

export async function expectNight(page: Page): Promise<void> {
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-world', 'night');
  await expect(html).not.toHaveAttribute('data-arriving', '', { timeout: 6000 });
  await expect(page.locator('.owl-flight')).toHaveCount(0, { timeout: 6000 });
}

/** The section is closed: no unlock flag in the page or in storage. */
export async function expectLocked(page: Page): Promise<void> {
  await expect(page.locator('html')).not.toHaveAttribute('data-unlocked', '');
  expect(await page.evaluate(() => sessionStorage.getItem('night-owl:unlocked'))).toBeNull();
}

/** Follow the wordmark home, the way a visitor would. */
export const homeLink = (page: Page) => page.getByRole('link', { name: 'Othman Nagifi' });

export async function openTab(page: Page, name: string | RegExp): Promise<void> {
  await openNav(page);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click();
}

const lin = (c: number) => {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const luminance = (r: number, g: number, b: number) =>
  0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);

/**
 * WCAG contrast of the warm white text against what is really behind it: the photograph through
 * the glass. Hides the text, screenshots the page and compares the ink with the brightest 5% of
 * pixels inside each element's box.
 */
export async function contrastOverScenery(
  page: Page,
  selectors: string[],
): Promise<Record<string, number>> {
  const ink = await page.evaluate(() => getComputedStyle(document.body).color);
  const [r, g, b] = ink.match(/\d+/g)!.map(Number) as [number, number, number];
  const inkL = luminance(r, g, b);

  const boxes: {
    selector: string;
    box: { x: number; y: number; width: number; height: number };
  }[] = [];
  for (const selector of selectors) {
    const box = await page.locator(selector).first().boundingBox();
    if (box) boxes.push({ selector, box });
  }
  await page.addStyleTag({
    content:
      '* { color: transparent !important; text-shadow: none !important; caret-color: transparent !important; } .owl, .terminal__cursor, .menu-toggle__bars, .icon { visibility: hidden !important; }',
  });
  await page.waitForTimeout(250);
  const { data, info } = await sharp(await page.screenshot())
    .raw()
    .toBuffer({ resolveWithObject: true });

  const ratios: Record<string, number> = {};
  for (const { selector, box } of boxes) {
    const values: number[] = [];
    const scale = info.width / page.viewportSize()!.width;
    for (
      let y = Math.floor(box.y * scale);
      y < Math.min(info.height, (box.y + box.height) * scale);
      y++
    ) {
      for (
        let x = Math.floor(box.x * scale);
        x < Math.min(info.width, (box.x + box.width) * scale);
        x++
      ) {
        const i = (y * info.width + x) * info.channels;
        values.push(luminance(data[i]!, data[i + 1]!, data[i + 2]!));
      }
    }
    values.sort((a, c) => a - c);
    const bright = values[Math.floor(values.length * 0.95)] ?? 0;
    ratios[selector] = (inkL + 0.05) / (bright + 0.05);
  }
  return ratios;
}
