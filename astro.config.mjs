// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://citiesskylinesmultiplayer.com',
  // Emit /faq.html rather than /faq/index.html. GitHub Pages serves it at
  // /faq with a 200, so existing URLs keep working without a redirect.
  build: { format: 'file' },
  trailingSlash: 'never',
  // Compression drops the whitespace between inline links and text at line
  // breaks ("this linkto"), so keep the markup as written.
  compressHTML: false,
  integrations: [
    // Keep non-page files such as /wiki-version.txt out of the sitemap.
    sitemap({ filter: (page) => !page.endsWith('.txt') }),
  ],
});
