import { existsSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { run, terminalLog } from './helpers';

/**
 * Names that must never reach a page, such as internal tool names. They live in a file git
 * ignores, so the list itself is never published.
 */
const PRIVATE_TERMS_FILE = new URL('../private-terms.local.txt', import.meta.url);
const privateTerms = existsSync(PRIVATE_TERMS_FILE)
  ? readFileSync(PRIVATE_TERMS_FILE, 'utf8')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
  : [];
const PHONE_NUMBER = /\(?\b\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b/;

const articles = [
  {
    slug: 'from-failing-pipelines-to-owning-my-first-rollout',
    title: 'From failing pipelines to owning my first rollout',
    category: 'Automation',
  },
  {
    slug: 'the-certificate-renewed',
    title: 'The certificate renewed. Why didn’t the service?',
    category: 'Software Engineering',
  },
  {
    slug: 'from-scratch-to-consulting-agency',
    title: 'From scratch to AI agents to a consulting agency',
    category: 'Entrepreneurship',
  },
];

const body = (page: Page) => page.locator('main .prose');

/** Open the hidden section for a test, the way a solved puzzle does. */
async function openNight(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    sessionStorage.setItem('night-owl:unlocked', '1');
    sessionStorage.setItem('night-owl:last-world', 'night');
  });
}

test.describe('blog', () => {
  test('lists exactly the three articles, each with what a reader needs to choose', async ({
    page,
  }) => {
    await page.goto('/blog/');
    const items = page.locator('.post-item');
    await expect(items).toHaveCount(3);
    await expect(items.getByRole('heading', { level: 2 })).toHaveText(articles.map((a) => a.title));
    for (const [i, article] of articles.entries()) {
      const item = items.nth(i);
      await expect(item).toContainText(article.category);
      await expect(item).toContainText('December 21, 2026');
      await expect(item).toContainText(/\d+ min read/);
      await expect(item).toContainText('Read the article');
      await expect(item.locator('.post-item__description')).not.toBeEmpty();
    }
    await expect(page.locator('main').getByText(/sample/i)).toHaveCount(0);
  });

  test('the whole entry opens its article', async ({ page }) => {
    await page.goto('/blog/');
    const entry = page.locator('.post-item').nth(1);
    const box = (await entry.locator('.post-item__description').boundingBox())!;
    await page.mouse.click(box.x + 10, box.y + box.height / 2);
    await expect(page).toHaveURL('/blog/the-certificate-renewed/');
  });

  for (const article of articles) {
    test(`${article.slug} starts with a way back to the blog`, async ({ page }) => {
      await page.goto(`/blog/${article.slug}/`);
      const back = page.getByRole('link', { name: 'Back to blog' });
      await expect(back).toHaveAttribute('href', '/blog/');
      const backBox = (await back.boundingBox())!;
      const titleBox = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
      expect(backBox.y).toBeLessThan(titleBox.y);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(article.title);
      await expect(page.locator('.article__meta')).toContainText(article.category);
      await back.click();
      await expect(page).toHaveURL('/blog/');
    });
  }
});

test.describe('what the articles claim', () => {
  test('the NDR article uses the resume figure as written', async ({ page }) => {
    await page.goto('/blog/from-failing-pipelines-to-owning-my-first-rollout/');
    await expect(body(page)).toContainText('50%');
    await expect(body(page)).toContainText('installation workflows');
  });

  test('the NSP article keeps every figure in its scope', async ({ page }) => {
    await page.goto('/blog/the-certificate-renewed/');
    const text = await body(page).innerText();
    for (const fact of [
      '45 minutes',
      '294 MB',
      '54 GB',
      '81 targets',
      '112 TLS listeners',
      'more than 100 pods',
      'cmctl renew',
    ]) {
      expect(text).toContain(fact);
    }
    expect(text).toMatch(/81 targets[\s\S]{0,60}covered by the regression/);
    expect(text).not.toContain('100%');
    expect(text).toMatch(/isn.t zero downtime/);
    expect(text).toContain('could be a future article');
  });

  test('the NSP article ends on a cliffhanger without giving the bug away', async ({ page }) => {
    await page.goto('/blog/the-certificate-renewed/');
    const text = await body(page).innerText();
    for (const spoiler of ['PKCS', '.der', 'decrypt_error', 'stale', 'stayed behind', 'modulus']) {
      expect(text).not.toContain(spoiler);
    }
    const teaser = page.getByRole('link', {
      name: /Curious what went wrong\? Enter the Bug Graveyard/,
    });
    await expect(teaser).toHaveAttribute('href', '/after-hours/the-key-stayed-behind/');
    await expect(teaser).toHaveAttribute('data-locked-link', '');
  });

  test('no internal names, phone numbers or local paths reach a page', async ({
    page,
    request,
  }) => {
    for (const path of [
      '/',
      '/story/',
      '/blog/',
      ...articles.map((a) => `/blog/${a.slug}/`),
      '/resume/',
      '/after-hours/',
      '/after-hours/the-key-stayed-behind/',
    ]) {
      const html = await (await request.get(path)).text();
      expect(html, `${path} contains a local path`).not.toContain('/Users/');
      expect(html, `${path} contains a phone number`).not.toMatch(PHONE_NUMBER);
      for (const banned of privateTerms) {
        expect(html, `${path} contains a private term`).not.toContain(banned);
      }
    }
    await page.goto('/');
  });
});

test.describe('diagrams', () => {
  test('the NSP article diagram is described, scrollable and opens full size', async ({
    page,
    request,
  }) => {
    await page.goto('/blog/the-certificate-renewed/');
    const figure = page.locator('figure.diagram');
    await expect(figure).toHaveCount(1);
    const frame = figure.getByRole('region', { name: /^Diagram: Three timelines/ });
    await expect(frame).toHaveAttribute('tabindex', '0');
    await expect(figure.locator('img')).toHaveAttribute('width', '960');
    const full = figure.getByRole('link', { name: 'Open the diagram full size' });
    const response = await request.get((await full.getAttribute('href'))!);
    expect(response.status()).toBe(200);
  });

  test('the hidden article keeps its TLS diagram, code and sections', async ({ page }) => {
    await openNight(page);
    await page.goto('/after-hours/the-key-stayed-behind/');
    await expect(
      page.getByRole('heading', { name: 'The certificate renewed. The key stayed behind.' }),
    ).toBeVisible();
    await expect(page.locator('figure.diagram img')).toHaveAttribute(
      'src',
      '/diagrams/nsp-stale-der-tls13.svg',
    );
    await expect(page.locator('figure.diagram img')).toHaveAttribute('alt', /.{40,}/);
    await expect(page.locator('pre.astro-code')).toHaveCount(1);
    await expect(page.locator('main .prose h2')).toHaveCount(3);
    await expect(
      page.getByRole('link', { name: 'Back to the Bug Graveyard' }).first(),
    ).toHaveAttribute('href', '/after-hours/#graveyard');
  });
});

test.describe('resume', () => {
  test('offers a download, a new tab and a preview of the PDF', async ({ page, request }, info) => {
    await page.goto('/resume/');
    const download = page.getByRole('link', { name: 'Download resume' });
    await expect(download).toHaveAttribute('href', '/resume/Othman_Nagifi_Resume.pdf');
    await expect(download).toHaveAttribute('download', 'Othman_Nagifi_Resume.pdf');
    const newTab = page.getByRole('link', { name: /Open in a new tab/ });
    await expect(newTab).toHaveAttribute('target', '_blank');
    await expect(newTab).toHaveAttribute('rel', /noopener/);

    const pdf = await request.get('/resume/Othman_Nagifi_Resume.pdf');
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()['content-type']).toContain('application/pdf');

    const preview = page.locator('object.resume__preview');
    if ((info.project.use.viewport?.width ?? 0) >= 768) {
      await expect(preview).toBeVisible();
    } else {
      await expect(preview).toBeHidden();
      await expect(page.getByText('On a small screen the PDF is easier to read')).toBeVisible();
    }
  });
});

test.describe('one story across the pages', () => {
  test('the homepage lists both positions and links each to its story', async ({ page }) => {
    await page.goto('/');
    const career = page.getByRole('region', { name: 'Internships', exact: true });
    await expect(career.getByRole('heading', { level: 3 })).toHaveText([
      'Software Developer Intern',
      'Automation Engineer Intern',
    ]);
    await expect(career).toContainText('Sep 2026 – Jan 2027');
    await expect(career).toContainText('Jan 2026 – Aug 2026');
    await expect(career).toContainText('First four months');
    await expect(career).toContainText('Next four months');
    await career.getByRole('link', { name: /The certificate renewed/ }).click();
    await expect(page).toHaveURL('/blog/the-certificate-renewed/');
  });

  test('My Story links to the articles, and the links resolve', async ({ page }) => {
    await page.goto('/story/');
    await expect(page.getByText('born and raised in Morocco')).toBeVisible();
    await expect(page.getByText('Written in December 2026')).toBeVisible();
    await expect(page.locator('main .sample-tag')).toHaveCount(0);
    for (const [name, url] of [
      [
        'how failed deployments led to my first rollout',
        '/blog/from-failing-pipelines-to-owning-my-first-rollout/',
      ],
      [
        'what happens when a certificate renews but the service doesn’t',
        '/blog/the-certificate-renewed/',
      ],
      [
        'why I want to build a software and AI consulting agency',
        '/blog/from-scratch-to-consulting-agency/',
      ],
    ] as const) {
      await expect(page.getByRole('link', { name })).toHaveAttribute('href', url);
    }
    await expect(page.locator('main a[href="/experience/"]')).toHaveCount(0);
  });

  test('the recruiter summary reads from the same records', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Me in 30 seconds' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Software Developer Intern, Nokia');
    await expect(dialog).toContainText('University of Ottawa');
    await expect(dialog).toContainText('Looking for Summer 2027 internships.');
    await expect(dialog.getByRole('link', { name: 'onagi094@uottawa.ca' })).toHaveAttribute(
      'href',
      'mailto:onagi094@uottawa.ca',
    );
    await expect(dialog).not.toContainText(/sample|The role you want next/i);
  });

  test('git log prints each position once', async ({ page }) => {
    await page.goto('/');
    await run(page, 'git log');
    const log = terminalLog(page);
    await expect(log).toContainText('Started as Software Developer Intern at Nokia NSP');
    await expect(log).toContainText('Finished as Automation Engineer Intern at Nokia NDR');
    await expect(log).toContainText('Started as Automation Engineer Intern at Nokia NDR');
  });

  test('the landscape photograph is credited', async ({ page }) => {
    await page.goto('/');
    const footer = page.getByRole('contentinfo');
    await expect(footer).toContainText('Holly Occhipinti');
    await expect(footer.getByRole('link', { name: 'CC BY 2.0' })).toHaveAttribute(
      'href',
      'https://creativecommons.org/licenses/by/2.0/',
    );
  });
});
