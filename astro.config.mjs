// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://citiesskylinesmultiplayer.com',
  build: {
    // Emit /faq.html rather than /faq/index.html. GitHub Pages serves it at
    // /faq with a 200, so existing URLs keep working without a redirect.
    format: 'file',
    // The stylesheet is small (~4 KB gzipped), so inline it rather than make
    // the browser wait on a separate render-blocking request.
    inlineStylesheets: 'always',
  },
  trailingSlash: 'never',
  // Compression drops the whitespace between inline links and text at line
  // breaks ("this linkto"), so keep the markup as written.
  compressHTML: false,
  // Self-hosted from the installed @fontsource packages. Astro preloads the
  // files and generates size-matched fallback fonts, so text doesn't shift
  // when the web fonts finish loading.
  fonts: [
    {
      provider: fontProviders.npm({ remote: false }),
      name: 'PT Sans',
      cssVariable: '--font-pt-sans',
      weights: [400, 700],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['sans-serif'],
      options: { package: '@fontsource/pt-sans' },
    },
    {
      provider: fontProviders.npm({ remote: false }),
      name: 'Montserrat',
      cssVariable: '--font-montserrat',
      weights: [600],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['sans-serif'],
      options: { package: '@fontsource/montserrat' },
    },
  ],
  integrations: [
    // Keep non-page files such as /wiki-version.txt out of the sitemap.
    sitemap({ filter: (page) => !page.endsWith('.txt') }),
  ],
});
