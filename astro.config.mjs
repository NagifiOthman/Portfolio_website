// @ts-check
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import { diagramsPlugin } from './src/lib/rehype-diagrams.mjs';

// Static output. Add `site` once the real domain is known (needed for the sitemap).
export default defineConfig({
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  // The Experience page became the blog's internship stories.
  redirects: {
    '/experience/': '/blog/',
  },
  markdown: {
    shikiConfig: { theme: 'github-dark-default' },
    processor: satteri({ hastPlugins: [diagramsPlugin] }),
  },
});
