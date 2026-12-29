// Acceptance runner. Usage: BASE_URL=http://localhost:4321 node tests/acceptance/run.mjs
// One line per check; exits 1 on any failure. Localhost only; non-local requests are aborted.
import { readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const PW = process.env.PLAYWRIGHT_MODULE || 'playwright';
const { chromium } = await import(PW);
const base = (process.env.BASE_URL || 'http://localhost:4321').replace(/\/$/, '');
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(base)) { console.error('BASE_URL must be localhost'); process.exit(2); }

try { await fetch(base + '/'); } catch (e) { console.error(`BASE_URL ${base} unreachable: ${e.cause?.code || e.message}`); process.exit(2); }

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});

let fails = 0, total = 0;
const check = async (name, fn) => {
  if (process.env.ONLY && !new RegExp(process.env.ONLY).test(name)) return;
  total++;
  try { await fn(); console.log(`PASS ${name}`); }
  catch (e) { fails++; console.log(`FAIL ${name}\n     ${String(e.message || e).split('\n').join('\n     ')}`); }
};

// A page in a fresh context; collects page errors; aborts non-local requests.
const open = async (path, { viewport = { width: 1280, height: 800 }, ...opts } = {}) => {
  const context = await browser.newContext({ viewport, ...opts });
  await context.route(/^(?!https?:\/\/(localhost|127\.0\.0\.1)[:/]|data:|blob:)/, (r) => r.abort());
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(`${m.text()} ${m.location().url}`); });
  const res = path == null ? null : await page.goto(base + path, { waitUntil: 'load' });
  page.close2 = () => context.close();
  return { page, res, context };
};
const assert = (c, m) => { if (!c) throw new Error(m); };
const norm = (s) => s.replace(/\s+/g, ' ').trim();

const ctx = { base, browser, check, open, assert, norm };
const dir = dirname(fileURLToPath(import.meta.url));
for (const f of readdirSync(dir).filter((f) => f.endsWith('.spec.mjs')).sort()) {
  await (await import(pathToFileURL(join(dir, f)))).default(ctx);
}
await browser.close();
console.log(`\n${total} checks, ${fails} failed`);
process.exit(fails || !total ? 1 : 0);
