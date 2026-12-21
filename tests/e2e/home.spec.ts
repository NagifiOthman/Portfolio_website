import { expect, test, type Page } from '@playwright/test';
import {
  expectNoHorizontalOverflow,
  openNav,
  run,
  terminalInput,
  terminalLog,
  touchSwipe,
} from './helpers';

test.describe('navigation', () => {
  const tabs = [
    ['My Story', '/story/', 'My Story'],
    ['Blog', '/blog/', 'Blog'],
    ['Resume', '/resume/', 'Resume'],
  ] as const;

  test('the header has exactly four links, in order, and no Experience', async ({ page }) => {
    await page.goto('/');
    await openNav(page);
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link')).toHaveText([
      'My Story',
      'Blog',
      /For Tech Nerds Only/,
      'Resume',
    ]);
    await expect(page.getByRole('link', { name: 'Experience' })).toHaveCount(0);
  });

  for (const [name, path, heading] of tabs) {
    test(`${name} opens ${path}`, async ({ page }) => {
      await page.goto('/');
      await openNav(page);
      await page
        .getByRole('navigation', { name: 'Main' })
        .getByRole('link', { name, exact: true })
        .click();
      await expect(page).toHaveURL(path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    });
  }

  test('the old Experience address leads to the blog', async ({ page }) => {
    await page.goto('/experience/');
    await expect(page).toHaveURL('/blog/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Blog');
  });

  test('the wordmark returns home', async ({ page }) => {
    await page.goto('/blog/');
    await page.getByRole('link', { name: 'Othman Nagifi' }).click();
    await expect(page).toHaveURL('/');
  });

  test('the mobile menu opens and closes with a visible action and Escape', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Menu' });
    test.skip(!(await toggle.isVisible()), 'Links are always visible on wide screens');
    const blog = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Blog' });
    await toggle.click();
    await expect(blog).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(blog).toBeHidden();
    await toggle.click();
    await page.keyboard.press('Escape');
    await expect(blog).toBeHidden();
    await expect(toggle).toBeFocused();
  });

  test('pages have no horizontal overflow', async ({ page }) => {
    for (const path of [
      '/',
      '/story/',
      '/blog/',
      '/blog/the-certificate-renewed/',
      '/blog/from-failing-pipelines-to-owning-my-first-rollout/',
      '/resume/',
      '/after-hours/',
      '/after-hours/the-key-stayed-behind/',
    ]) {
      await page.goto(path);
      await expectNoHorizontalOverflow(page);
    }
  });
});

test.describe('first view', () => {
  test('says who and where, with "Othman." in true italic', async ({ page }) => {
    await page.goto('/');
    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toHaveText('Hi, I’m Othman.');
    await expect(title.locator('em')).toHaveText('Othman.');
    await expect(title.locator('em')).toHaveCSS('font-style', 'italic');
    await expect(page.getByText('Software engineer in Ottawa, Canada.')).toBeVisible();
    // A real italic face is loaded, not a slanted upright.
    expect(
      await page.evaluate(() => document.fonts.check('italic 400 64px "Bodoni Moda"', 'Othman.')),
    ).toBe(true);
  });

  test('has no buttons, panels or header bar: only type, the prompt and the owl', async ({
    page,
  }) => {
    await page.goto('/');
    const firstView = page.locator('[data-first-view]');
    await expect(firstView.locator('.hero').getByRole('button')).toHaveCount(0);
    await expect(firstView.locator('.hero').getByRole('link')).toHaveCount(0);
    await expect(page.locator('.site-header')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(terminalInput(page)).toBeInViewport();
    await expect(page.locator('[data-owl]')).toBeInViewport();
    await expect(terminalInput(page)).toHaveAttribute('placeholder', 'help');
  });

  test('the photograph and the glass sit behind the content and never move', async ({ page }) => {
    await page.goto('/');
    const scenery = page.locator('[data-scenery]');
    await expect(scenery).toHaveCSS('position', 'fixed');
    await expect(scenery).toHaveCSS('pointer-events', 'none');
    await expect(scenery).toHaveAttribute('aria-hidden', 'true');
    // No interface is baked into the image: the scenery holds pictures and glass only.
    await expect(scenery.locator('a, button, input, h1, p')).toHaveCount(0);
  });

  test('the glass deepens below the first view', async ({ page }) => {
    await page.goto('/');
    const deep = page.locator('[data-deep-tint]');
    await expect(deep).toHaveCSS('opacity', '0');
    await page.getByRole('heading', { name: 'Internships', exact: true }).scrollIntoViewIfNeeded();
    await expect(page.locator('html')).toHaveAttribute('data-deep', '');
    await expect(deep).toHaveCSS('opacity', '1');
  });
});

test.describe('Me in 30 seconds', () => {
  test('opens without the terminal, closes with Escape and restores focus', async ({ page }) => {
    await page.goto('/');
    const trigger = page.getByRole('button', { name: 'Me in 30 seconds' });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: /Me in 30 seconds/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'View resume' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('closes with the visible Close button', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Me in 30 seconds' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('stays under 90 words', async ({ page }) => {
    await page.goto('/');
    const text = await page.locator('[data-brief]').innerText();
    expect(text.split(/\s+/).filter(Boolean).length).toBeLessThan(90);
  });
});

test.describe('photo stack', () => {
  const position = (page: Page) => page.locator('[data-position]').first();
  const deck = (page: Page) => page.locator('[data-deck]').first();

  test('starts with the portrait and describes every photo', async ({ page }) => {
    await page.goto('/');
    const first = page.locator('[data-card][data-pos="0"] img').first();
    await expect(first).toHaveAttribute('alt', /wooden rail/);
    for (const alt of await page
      .locator('[data-card] img')
      .evaluateAll((imgs) => imgs.map((img) => img.getAttribute('alt') ?? ''))) {
      expect(alt.length).toBeGreaterThan(20);
    }
  });

  test('photos without a note on the back do not flip', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-flip]')).toHaveCount(0);
    await expect(page.locator('[data-back]')).toHaveCount(0);
  });

  test('previous and next buttons move through the photos', async ({ page }) => {
    await page.goto('/');
    await expect(position(page)).toHaveText('1 / 3');
    await page.getByRole('button', { name: 'Next photo' }).first().click();
    await expect(position(page)).toHaveText('2 / 3');
    await page.getByRole('button', { name: 'Previous photo' }).first().click();
    await page.getByRole('button', { name: 'Previous photo' }).first().click();
    await expect(position(page)).toHaveText('3 / 3');
  });

  test('arrow keys move through the photos when focused', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Next photo' }).first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(position(page)).toHaveText('2 / 3');
    await page.keyboard.press('ArrowLeft');
    await expect(position(page)).toHaveText('1 / 3');
  });

  test('a mouse drag moves to the next photo', async ({ page }) => {
    await page.goto('/');
    await deck(page).scrollIntoViewIfNeeded();
    const box = (await deck(page).boundingBox())!;
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width * 0.75, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.25, y + 6, { steps: 8 });
    await page.mouse.up();
    await expect(position(page)).toHaveText('2 / 3');
  });

  test('a touch swipe moves photos; a vertical drag does not', async ({ page }, info) => {
    test.skip(!info.project.use.hasTouch, 'Touch only');
    await page.goto('/');
    await deck(page).scrollIntoViewIfNeeded();
    const box = (await deck(page).boundingBox())!;
    const mid = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await touchSwipe(page, { x: mid.x + 90, y: mid.y }, { x: mid.x - 90, y: mid.y + 8 });
    await expect(position(page)).toHaveText('2 / 3');
    await touchSwipe(page, { x: mid.x, y: mid.y + 60 }, { x: mid.x + 10, y: mid.y - 60 });
    await expect(position(page)).toHaveText('2 / 3');
  });
});

test.describe('terminal', () => {
  test('does not take focus on load, and keeps its history out of sight until used', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(terminalInput(page)).not.toBeFocused();
    await expect(terminalLog(page)).toBeHidden();
    await terminalInput(page).focus();
    await expect(terminalLog(page)).toBeVisible();
    await expect(terminalLog(page)).toContainText('Type help');
  });

  test('help lists public commands only', async ({ page }) => {
    await page.goto('/');
    await run(page, 'help');
    await expect(terminalLog(page)).toContainText('whoami');
    await expect(terminalLog(page)).not.toContainText('coffee');
  });

  test('navigation commands reach their pages', async ({ page }) => {
    await page.goto('/');
    await run(page, 'blog');
    await expect(page).toHaveURL('/blog/');
  });

  test('brief opens the recruiter summary', async ({ page }) => {
    await page.goto('/');
    await run(page, 'brief');
    await expect(page.getByRole('dialog', { name: /Me in 30 seconds/ })).toBeVisible();
  });

  test('unknown input is shown as plain text and does nothing', async ({ page }) => {
    await page.goto('/');
    let dialogs = 0;
    page.on('dialog', () => dialogs++);
    await run(page, '<img src=x onerror=alert(1)>');
    await expect(terminalLog(page)).toContainText('Command not found: <img src=x');
    await expect(terminalLog(page).locator('img')).toHaveCount(0);
    expect(dialogs).toBe(0);
    await expect(page).toHaveURL('/');
  });

  test('Up and Down recall earlier commands', async ({ page }) => {
    await page.goto('/');
    await run(page, 'whoami');
    await run(page, 'ls');
    await terminalInput(page).press('ArrowUp');
    await expect(terminalInput(page)).toHaveValue('ls');
    await terminalInput(page).press('ArrowUp');
    await expect(terminalInput(page)).toHaveValue('whoami');
    await terminalInput(page).press('ArrowDown');
    await expect(terminalInput(page)).toHaveValue('ls');
  });

  test('the owl suggests a secret, and all four secrets are celebrated', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Ask the owl for a hint' }).click();
    await expect(terminalLog(page).locator('.line--owl')).toHaveCount(1);
    for (const secret of ['coffee', 'git log', 'cat secrets.txt']) await run(page, secret);
    await run(page, 'sudo hire me');
    await expect(page.getByRole('dialog')).toContainText('sudo accepted');
    await page.keyboard.press('Escape');
    await expect(terminalLog(page)).toContainText(
      "All four secrets! You're officially a night owl.",
    );
  });
});

test.describe('the owl', () => {
  const owl = (page: Page) => page.locator('[data-owl]');
  const bubble = (page: Page) => page.locator('.owl-bubble');

  test('sleeps, wakes on the first keystroke and calls once', async ({ page }) => {
    await page.goto('/');
    await expect(owl(page)).not.toHaveAttribute('data-awake', '');
    await expect(bubble(page)).toBeHidden();

    await terminalInput(page).focus();
    await expect(owl(page)).not.toHaveAttribute('data-awake', '');

    await terminalInput(page).pressSequentially('he');
    await expect(owl(page)).toHaveAttribute('data-awake', '');
    await expect(bubble(page)).toBeVisible();
    await expect(bubble(page)).toHaveText("hoo-h'HOO-hoo-hoo");
    await expect(terminalInput(page)).toBeFocused();

    // The call never covers the field.
    const b = (await bubble(page).boundingBox())!;
    const i = (await terminalInput(page).boundingBox())!;
    const overlaps =
      b.x < i.x + i.width && i.x < b.x + b.width && b.y < i.y + i.height && i.y < b.y + b.height;
    expect(overlaps).toBe(false);

    // Shown for about two and a half seconds, then gone; more typing doesn't repeat it.
    await page.waitForTimeout(1500);
    await expect(bubble(page)).toBeVisible();
    await expect(bubble(page)).toBeHidden({ timeout: 3000 });
    await terminalInput(page).pressSequentially('lp');
    await page.waitForTimeout(500);
    await expect(bubble(page)).toBeHidden();
    await expect(owl(page)).toHaveAttribute('data-awake', '');
  });

  test('wakes for pasted text too, and falls asleep after a quiet spell', async ({ page }) => {
    await page.clock.install();
    await page.goto('/');
    await terminalInput(page).focus();
    await page.keyboard.insertText('whoami');
    await expect(owl(page)).toHaveAttribute('data-awake', '');
    await page.clock.fastForward(12_000);
    await expect(owl(page)).toHaveAttribute('data-awake', '');
    await page.clock.fastForward(8_000);
    await expect(owl(page)).not.toHaveAttribute('data-awake', '');
  });

  test('makes no sound', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { sounds: number; AudioContext: typeof AudioContext };
      w.sounds = 0;
      const Base = w.AudioContext;
      w.AudioContext = class extends Base {
        constructor(...args: ConstructorParameters<typeof AudioContext>) {
          super(...args);
          w.sounds++;
        }
      };
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        w.sounds++;
        return play.call(this);
      };
    });
    await page.goto('/');
    await terminalInput(page).pressSequentially('help');
    await expect(bubble(page)).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { sounds: number }).sounds)).toBe(0);
    await expect(page.locator('audio, video')).toHaveCount(0);
  });

  test('stays asleep without breathing when motion is reduced', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    expect(
      await page.evaluate(() => document.querySelector('[data-owl] svg')!.getAnimations().length),
    ).toBe(0);
  });
});
