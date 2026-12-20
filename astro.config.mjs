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
  // Adds a Content-Security-Policy <meta> tag to every page, with hashes for
  // the inline scripts and styles Astro emits. Cloudflare sends a broader
  // policy as a header (with frame-ancestors, which a <meta> tag can't set);
  // browsers enforce both, so this one is what actually limits scripts.
  // No Markdown pages use Astro's highlighter (the wiki is rendered in
  // src/lib/wiki.ts), and Shiki's inline styles would conflict with the CSP.
  markdown: { syntaxHighlight: false },
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self'",
        "font-src 'self'",
        // Cloudflare Web Analytics: Cloudflare injects the beacon script, and
        // it reports to cloudflareinsights.com.
        "connect-src 'self' https://cloudflareinsights.com",
        'frame-src https://www.youtube-nocookie.com',
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'none'",
      ],
      scriptDirective: {
        resources: ["'self'", 'https://static.cloudflareinsights.com'],
      },
    },
  },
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
