# Cities: Skylines Multiplayer Website

Source for [citiesskylinesmultiplayer.com](https://citiesskylinesmultiplayer.com), built with [Astro](https://astro.build) as a fully static site and deployed to GitHub Pages.

## Structure

- `src/pages/index.astro`: the home page (install and usage guide).
- `src/pages/faq.astro`, `src/pages/supported-mods.astro`: rendered at build time from the [CSM GitHub wiki](https://github.com/CitiesSkylinesMultiplayer/CSM/wiki) pages `Frequently-Asked-Questions` and `Supported-Mods`. Edit the wiki, not this repo, to change them.
- `src/layouts/BaseLayout.astro`: page shell, SEO meta tags and structured data.
- `src/styles/global.css`: all styles.

## Development

Requires Node.js 22 or later.

```sh
npm install
npm run dev      # dev server at http://localhost:4321
npm run build    # production build in dist/
npm run preview  # serve dist/ locally
npm run check    # type-check
```

## Deployment

`.github/workflows/pages.yml` builds and deploys on every push to `master`, daily (to pick up wiki edits), and on demand from the Actions tab. If the wiki can't be fetched the build fails and the previous version stays live.
