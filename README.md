# t/m

The source of my site: Astro and TypeScript, built for Cloudflare Workers with `@astrojs/cloudflare`.

## Run it

```
npm ci
npm run dev       # local, with reload
npm run build     # build into .cloudflare/output/v1/workers/default/assets
npm run preview   # serve the build locally
npm run check     # type check
```

Needs Node 22.23.4 or newer.

## Acceptance tests

Start the dev or preview server (Astro serves on `http://localhost:4321`), then in another shell:

```
PRIVATE_TERMS_FILE=<file> BASE_URL=http://localhost:4321 node tests/acceptance/run.mjs
```

`BASE_URL` must be localhost. Two optional variables: `PLAYWRIGHT_MODULE` is the path to a Playwright `index.mjs` (default: the installed `playwright` package) and `CHROME_PATH` is a Chromium binary to use instead of Playwright's own.

## Layout

- `src/pages/`: one file per page (home, about, call, privacy, security, 404), and `services/` for the Sprint, Chief AI Officer and due diligence pages.
- `src/layouts/Base.astro`: the head and shell every page shares.
- `src/components/`: header (with the Services disclosure), footer, mark, seam, words, the close block and the list of offers the header and home share.
- `src/scripts/`: the WebGL2 ripple field (`field.js`, mounted by `mount.js`), the header and form scripts, and small helpers, plain modules.
- `src/styles/`: `site.css` (tokens and styles), `ripple.css` (the field's CSS and its fallback), `services.css` (the Services nav, offers and variants).
- `public/`: the favicon, the Rethink Sans font (SIL Open Font Licence, file included) and the SVGs in `img/`.
- `tests/acceptance/`: the Playwright acceptance specs and their runner.

## Not set up yet

The deploy target is Cloudflare Workers. Hosting, DNS and deploys are not set up.
