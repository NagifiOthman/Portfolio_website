import { expect, test, type Page } from '@playwright/test';
import {
  expectDaylight,
  expectLocked,
  expectNight,
  openTab,
  question,
  run,
  terminalInput,
  terminalLog,
  unlock,
} from './helpers';

const nightTitle = (page: Page) => page.getByRole('heading', { name: 'After Hours', level: 1 });
const gate = (page: Page) => page.getByRole('heading', { name: 'Locked, for now.' });
const bugTitle = (page: Page) =>
  page.getByRole('heading', { name: 'The certificate renewed. The key stayed behind.', level: 1 });

test.describe('the way in', () => {
  test('a locked link explains the lock in the terminal and starts the puzzle', async ({
    page,
  }) => {
    await page.goto('/');
    await openTab(page, /For Tech Nerds Only/);
    await expect(page).toHaveURL('/');
    await expect(terminalInput(page)).toBeFocused();
    const log = terminalLog(page);
    await expect(log).toContainText('access --after-hours');
    await expect(log).toContainText('Access denied.');
    await expect(log).toContainText("Looks like you're trying to enter the nerd zone.");
    await expect(log).toContainText('The owl has one little challenge for you.');
    await expect(log).toContainText('Solve the puzzle below to get in.');
    await expect(question(page)).toContainText('What does print(len("owl")) display?');
  });

  test('the Bug Graveyard link on the homepage does the same', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Enter the Bug Graveyard' }).click();
    await expect(terminalInput(page)).toBeFocused();
    await expect(terminalLog(page)).toContainText('Access denied.');
    await expect(page).toHaveURL('/');
  });

  test('a wrong answer gives a hint and allows another try', async ({ page }) => {
    await page.goto('/');
    await run(page, 'play');
    await expect(question(page)).toContainText('What does print(len("owl")) display?');
    await run(page, '4');
    await expect(terminalLog(page)).toContainText('Not quite. Hint:');
    await page.getByRole('button', { name: 'Ask the owl for a hint' }).click();
    await expect(terminalLog(page).locator('.line--owl').last()).toContainText('len() counts');
    await run(page, 'next');
    await expect(question(page)).toContainText('right next to this prompt. What am I?');
    await run(page, 'owl');
    await page.waitForURL('**/after-hours/');
  });

  test('Escape and home leave the challenge', async ({ page }) => {
    await page.goto('/');
    await run(page, 'play');
    await terminalInput(page).press('Escape');
    await expect(terminalLog(page)).toContainText('Puzzle closed.');
    await run(page, 'play');
    await run(page, 'home');
    await expect(terminalLog(page)).toContainText('Puzzle closed.');
  });

  test('the owl flies for about three and a half seconds, flapping, then night appears', async ({
    page,
  }) => {
    await page.goto('/');
    await unlock(page);
    const flight = page.locator('.owl-flight');
    await expect(flight).toHaveCount(1);
    const started = Date.now();
    const wingAnimations = await page.evaluate(
      () => document.querySelector('.owl-flight [data-wing]')?.getAnimations().length ?? 0,
    );
    expect(wingAnimations).toBeGreaterThan(0);
    // The perched owl is the one flying: it isn't shown twice.
    await expect(page.locator('[data-owl]')).toBeHidden();
    await expect(flight).toHaveCount(0, { timeout: 6000 });
    expect(Date.now() - started).toBeGreaterThan(2500);
    await expectNight(page);
    await expect(nightTitle(page)).toBeVisible();
    await expect(page.locator('[data-reveal]').first()).toHaveCSS('opacity', '1');
    await expect(page.locator('[data-owl]')).toBeVisible();

    // A refresh inside the section keeps it open, without a second flight.
    await page.reload();
    await expect(nightTitle(page)).toBeVisible();
    await page.waitForTimeout(400);
    await expect(flight).toHaveCount(0);
  });

  test('the night landing links to the Bug Graveyard', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await unlock(page);
    await page.getByRole('link', { name: 'Explore the Bug Graveyard' }).click();
    await expect(page).toHaveURL('/after-hours/#graveyard');
    await expect(page.getByRole('heading', { name: 'Bug Graveyard', level: 2 })).toBeInViewport();
  });

  test('a direct visit meets the puzzle, and solving it opens the page in place', async ({
    page,
  }) => {
    await page.goto('/after-hours/');
    await expect(gate(page)).toBeVisible();
    await expect(page.locator('html')).not.toHaveAttribute('data-world', 'night');
    await expect(nightTitle(page)).toBeHidden();
    await expect(terminalLog(page)).toContainText('Access denied.');
    await expect(question(page)).toBeVisible();
    await expect(terminalInput(page)).not.toBeFocused();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await run(page, '3');
    await expect(nightTitle(page)).toBeVisible();
    await expect(gate(page)).toBeHidden();
    await expectNight(page);
  });

  test('a hidden article visited directly is locked too', async ({ page }) => {
    await page.goto('/after-hours/the-key-stayed-behind/');
    await expect(gate(page)).toBeVisible();
    await expect(bugTitle(page)).toBeHidden();
    await expect(terminalLog(page)).toContainText('Access denied.');
    await run(page, '3');
    await expect(bugTitle(page)).toBeVisible();
    await expect(page).toHaveURL('/after-hours/the-key-stayed-behind/');
  });
});

test.describe('where the puzzle leads', () => {
  test('the article teaser goes to the hidden article after the puzzle, never around it', async ({
    page,
  }) => {
    await page.goto('/blog/the-certificate-renewed/');
    const teaser = page.getByRole('link', {
      name: /Curious what went wrong\? Enter the Bug Graveyard/,
    });
    await teaser.click();
    await expect(page).toHaveURL('/blog/the-certificate-renewed/');
    await expect(terminalInput(page)).toBeFocused();
    await expect(terminalLog(page)).toContainText('Access denied.');
    await run(page, '3');
    await page.waitForURL('**/after-hours/the-key-stayed-behind/');
    await expect(bugTitle(page)).toBeVisible({ timeout: 6000 });
    await expectNight(page);
  });

  test('only pages of the hidden section can be a destination', async ({ page }) => {
    await page.goto('/');
    const routes = await page.evaluate(
      () => JSON.parse(document.getElementById('night-routes')!.textContent!) as string[],
    );
    expect(routes).toEqual(['/after-hours/', '/after-hours/the-key-stayed-behind/']);
  });
});

test.describe('one visit at a time', () => {
  test('moving between night pages needs no puzzle', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await unlock(page);
    await page
      .getByRole('link', { name: 'The certificate renewed. The key stayed behind.' })
      .click();
    await expect(bugTitle(page)).toBeVisible();
    await expect(gate(page)).toBeHidden();
    await expectNight(page);
    await page.getByRole('link', { name: 'Back to the Bug Graveyard' }).first().click();
    await expect(page).toHaveURL('/after-hours/#graveyard');
    await expect(nightTitle(page)).toBeVisible();
  });

  test('leaving for any daytime page locks the section again', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await unlock(page);
    await expectNight(page);
    await openTab(page, 'My Story');
    await page.waitForURL('**/story/');
    await expectDaylight(page);
    await expectLocked(page);
    await openTab(page, /For Tech Nerds Only/);
    await expect(terminalLog(page)).toContainText('Access denied.');
    await expect(page).toHaveURL('/story/');
  });

  test('sunrise from the terminal leaves and locks up', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await unlock(page);
    await run(page, 'sunrise');
    await page.waitForURL('/');
    await expectDaylight(page);
    await expectLocked(page);
    await run(page, 'sunrise');
    await expect(terminalLog(page)).toContainText('already daytime');
  });

  test('Back after leaving does not reopen the section', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await unlock(page);
    await expectNight(page);
    await page.getByRole('link', { name: 'Othman Nagifi' }).click();
    await page.waitForURL('/');
    await expectLocked(page);
    await page.goBack();
    await expect(page).toHaveURL('/after-hours/');
    await expect(gate(page)).toBeVisible();
    await expect(nightTitle(page)).toBeHidden();
    await expect(page.locator('html')).not.toHaveAttribute('data-world', 'night');
    await expect(question(page)).toBeVisible();
  });

  test('without session storage the section opens in place', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'sessionStorage', {
        get() {
          throw new DOMException('Blocked', 'SecurityError');
        },
      });
    });
    await page.goto('/');
    await run(page, 'play');
    await run(page, '3');
    await expect(nightTitle(page)).toBeVisible();
    await expect(page).toHaveURL('/');
    await expect(page.locator('html')).toHaveAttribute('data-world', 'night');
    await expect(page.getByRole('heading', { name: 'Bug Graveyard' })).toBeAttached();
    // The terminal on the swapped-in section still works.
    await run(page, 'ls');
    await expect(terminalLog(page)).toContainText('(unlocked)');
  });

  test('with reduced motion there is no flight and the night shows at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await unlock(page);
    await expect(nightTitle(page)).toBeVisible();
    await expect(page.locator('[data-reveal]').first()).toHaveCSS('opacity', '1');
    await expect(page.locator('.owl-flight')).toHaveCount(0);
  });

  test('on a reading page the locked link opens the terminal at the end of the page', async ({
    page,
  }) => {
    await page.goto('/blog/');
    await expect(terminalLog(page)).toBeHidden();
    await openTab(page, /For Tech Nerds Only/);
    await expect(terminalInput(page)).toBeFocused();
    await expect(terminalInput(page)).toBeInViewport();
    await expect(terminalLog(page)).toContainText('Access denied.');
  });
});
