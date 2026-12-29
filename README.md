# daisy

The source of pickdaisy.ai: a static Astro site, served by Cloudflare Workers static assets.

## Run it

```
npm ci
npm run dev       # local, with reload
npm run build     # build into dist/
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

- `src/pages/`: home, `services/sprint`, call and 404.
- `src/layouts/Base.astro`: the head and shell every page shares.
- `src/components/`: header, footer and the close block of home and Sprint.
- `src/svg/`: the petal drawings, inlined into the pages.
- `src/data/tasks.js`: the made-up tasks of the home demonstration.
- `src/scripts/`: the petal canvas (`field.js`), shared behaviour (`ui.js`), the home story and demonstration, and the call form.
- `src/styles/`: `theme.css` (colours and faces), `base.css` (layout and components), `direction.css` (what sets this design apart).
- `public/`: the favicon, the `_headers` file and the Rethink Sans and Newsreader fonts (SIL Open Font Licence, files included).
- `tests/acceptance/`: the Playwright acceptance specs and their runner.

## Deploy

`wrangler.jsonc` names the Worker (`daisy`), the custom domain (`pickdaisy.ai`) and the 404 page. Nothing is deployed yet, and the call form has no server: it opens the visitor’s own mail app with the answers filled in.
